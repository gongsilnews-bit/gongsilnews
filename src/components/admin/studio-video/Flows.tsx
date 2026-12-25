"use client";
import { REALTY, STUDIO } from "@/studio/edition"; // 새 studio — 부동산 기능·모양 스위치
import { askApp, ratioLocked, webRatio } from "../appOnly";

// 처음 화면(새로 만들기 · 프로젝트 열기) · 새로 만들기 창(만들 방법 4가지) · 촬영 영상 편집 · 롱폼→숏폼 · 녹화
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Clip, Folders, Layer, LibItem, Method, Project, Ratio, Recent, TrashItem, RecGeo, RecCap, RecGfx } from "./types";
import { RATIO_LABEL, RATIO_PICK, errText, fmtTime, uid, videoBridge, datedName, ymd } from "./types";
import { splitScript } from "./timeline";
import { useStudioWriter } from "@/components/admin/sections/useStudioWriter";
import { RecordMini, openMiniWindow } from "./RecordMini";
import { InkSettings } from "./InkSettings";
import { CamFxPanel } from "./CamFxPanel";
import { ColorDots } from "./ColorDots";
import { TextTabs } from "./TextTabs";
import { ColorPick, loadFont, registerFontDoc } from "./Pickers";
import type { SubLook, TextLook } from "./SubPresets";
import { partAt, BAND_IMG_MAX, BAND_SAMPLES, PART_BASE, addBandImgFile, drawBand, firstCap, getBandImgs, onBandImg, partFg, removeBandImg, type PartKey } from "./newsGfx";
/** 자막 배경 샘플 작은 그림 */
/** 자막 바꾸는 중 안내 — 미리보기 가운데 점 세 개 (2026-12-25 사장님 "클릭해서 바뀔 때 점점점"). 큰 녹화 창을 다시 그리지 않게 따로 */
const noteNews = () => window.dispatchEvent(new Event("gsv:newsNote"));
const NewsNote = () => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const f = () => { setOn(true); clearTimeout(t); t = setTimeout(() => setOn(false), 700); };
    window.addEventListener("gsv:newsNote", f);
    return () => { clearTimeout(t); window.removeEventListener("gsv:newsNote", f); };
  }, []);
  return on ? (
    <div data-news-note style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", zIndex: 60, pointerEvents: "none", padding: "22px 34px", borderRadius: 18, background: "rgba(10,10,12,0.72)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, whiteSpace: "nowrap" }}>
      <style>{"@keyframes gsvDot{0%,80%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}"}</style>
      <span style={{ display: "inline-flex", gap: 12 }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 16, height: 16, borderRadius: 8, background: "#fff", animation: `gsvDot 1s ${i * 0.16}s infinite` }} />)}</span>
      <span style={{ fontSize: 17, fontWeight: 700 }}>뉴스자막을 바꾸고 있습니다</span>
    </div>
  ) : null;
};
const bandThumbs = new Map<string, string>();
const bandThumb = (b: string) => {
  let u = bandThumbs.get(b);
  if (!u) {
    const c = document.createElement("canvas");
    c.width = 120;
    c.height = 40;
    drawBand(c.getContext("2d")!, b, 4, 6, 112, 28);
    u = c.toDataURL();
    bandThumbs.set(b, u);
  }
  return u;
};
import { GFX_COLOR, GFX_COLORS, GFX_COL_ROWS, type ColKey, GFX_NAMES, drawNewsGfx, gOn, okCrop, gPos, capAt, gfxItems, headInfo, type HeadInfo, mediaCueAt, scriptCapAt, headAt, cueHeadAt, type Trans, TRANS, hasHeadCues, hasCapCues, mediaSpanAt, type Move, moveOf, scriptCues, scriptLines, hasNewsLogo, okGfx, scriptHeads, setNewsLogoFile, type GKey, type NewsGfx } from "./newsGfx";
import { newsFromRec } from "./newsSub";
import { BG_PRESETS, COLOR_DEFAULT, COLOR_SWATCHES, NEWS_IMG_MAX, addNewsBgImageFile, backdropOf, backdropUrl, bgPresetThumb, colorStops, fxStream, getCamFx, getNewsBgImages, setCamFx, useCamFx, camFxOn, removeNewsBgImage } from "./camFx";
import { CAM_PHOTO_MAX, addCamPhotoFile, camPhotoStream, getCamPhotos, isCamPhoto, isFileSrc, recFileOf, recFileStream, removeCamPhoto, setRecFileVolume, type CamPhoto, type RecFile, type RecMotion } from "./recordFiles";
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
export function Home({ edit, onNew, onOpenPick, onOpen, onImported, onLink }: { /** 컷편집·텍스트편집 메뉴 — 그 방식으로 만든 것만 (방식을 모르는 옛 것은 둘 다에) */ edit?: "text" | "timeline"; onNew: () => void; onOpenPick: () => void; onOpen: (dir: string) => void; onImported?: (p: Project) => void; /** [링크로 만들기] — 주소를 주면 읽고 요약해 대본까지 (앱, 2026-11-11 사장님) */ onLink?: (url: string) => void }) {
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
  const shown = (recent || []).filter((r) => !edit || !r.edit || r.edit === edit).filter((r) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase()));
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
    // 2026-12-19 사장님: 대본 단계 "영상 종류(MD지침서)" 카드 느낌으로 · 12-23 웹도 PC 앱과 같게 — 왼쪽 정렬 제목·회색 설명 두 줄, 둥근 모서리, 큰 아이콘 상자 없음
    <button type="button" onClick={onClick}
      style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 8, minHeight: 112, padding: "20px 20px", borderRadius: 12, border: `1px solid ${primary ? C.accent : C.line2}`, background: primary ? "rgba(59,130,246,0.14)" : C.card, color: C.text, cursor: "pointer", fontFamily: FONT, textAlign: "left" }}
      onMouseEnter={(e) => { if (!primary) e.currentTarget.style.borderColor = C.accent; }} onMouseLeave={(e) => { if (!primary) e.currentTarget.style.borderColor = C.line2; }}>
      <span style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 15, fontWeight: 800 }}><Icon name={icon} size={16} />{title}</span>
      <span style={{ fontSize: 13, color: C.sub, lineHeight: 1.5 }}>{desc}</span>
    </button>
  );
  return (
    <div style={{ flex: 1, overflowY: "auto", background: C.bg, color: C.text, fontFamily: FONT }}>
      {foldersOpen && <FoldersDialog onClose={() => setFoldersOpen(false)} />}
      <div style={{ maxWidth: 980, margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
          {/* 웹·앱 같은 카드 4개 (2026-12-17) — 웹에서 안 되는 링크·가져오기는 누르면 앱 안내 */}
          {big("plus", "새로 만들기", "원하는 방식으로 새 영상을 만들어요", onNew, true)}
          {big("open", "프로젝트 열기", "저장한 프로젝트를 이어서 편집해요", onOpenPick)}
          {/* [링크로 만들기] 카드는 뺌 — 카드 3개: 새로 만들기 · 프로젝트 열기 · 가져오기 (2026-12-23 사장님) */}
          {(b.project.importList || web) && big("ai", "가져오기", "캡컷 프로젝트 · 프리미어·다빈치·파이널컷 XML 을 열어 마무리해요", () => { if (!askApp("videoImport") && onImported) setImportOpen(true); })}
        </div>
        {linkOpen && onLink && <LinkDialog onClose={() => setLinkOpen(false)} onGo={(u) => { setLinkOpen(false); onLink(u); }} />}
        {importOpen && onImported && <ImportDialog onClose={() => setImportOpen(false)} onDone={(p) => { setImportOpen(false); onImported(p); }} />}
        <div style={{ marginTop: 40 }}>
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
  const shown = METHODS.filter((m) => m.id !== "text"); // 웹도 PC 앱과 같게 (2026-12-23 사장님) // 대본 쓰고 편집은 뺌 (2026-12-18 사장님 — 공실뉴스studio 대본→큐시트 단계가 대신)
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
      {RATIO_PICK.map((r) => { // 앱은 모든 비율 · 웹은 9:16 만 (2026-12-23 사장님, 다른 비율은 "· 앱" 표시 → 앱 안내)
        const [w, h] = r.split(":").map(Number);
        const s = 40 / Math.max(w, h);
        return (
          <button key={r} type="button" onClick={() => { if (ratioLocked(r) && askApp("wide")) return; onChange(r); }} style={{ height: 120, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 6, border: `1px solid ${value === r ? C.accent : C.line2}`, background: value === r ? C.accentDim : C.card, color: C.text, cursor: "pointer", fontFamily: FONT }}>
            <span style={{ width: w * s, height: h * s, border: `2px solid ${C.text}`, borderRadius: 2 }} />
            <span style={{ fontSize: 15, fontWeight: 800 }}>{r}</span>
            <span style={{ fontSize: 13, color: C.sub }}>{RATIO_LABEL[r]}{ratioLocked(r) ? " · 앱" : ""}</span>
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
          // 레이어별 녹화 (2026-12-24) — 얼굴은 따로 찍은 파일로 보통 영상 레이어, 메인텍스트·이름표는 편집기 뉴스 자막으로 (글을 고칠 수 있게)
          const rx = items[i].rec;
          if (rx) {
            if (rx.cam) {
              try {
                const ca = await b.project.addAsset(rx.cam.id);
                p.assets[ca.id] = ca;
                // 2026-12-24 저녁 사장님 확정 (캡컷처럼): 메인 클립(V1) = 화면 녹화 — 소리·자막·문장 나누기 기준. 카메라는 녹화 때 층 순서대로 위 트랙 영상 레이어 (소리 꺼 둠)
                //  화면 녹화에 소리가 없을 때만 예전처럼 카메라가 메인
                const main = Boolean(ca.hasAudio && ca.kind === "video") && !a.hasAudio;
                p.recCam = { asset: ca.id, base: main ? ca.id : a.id, geo: rx.geo, ...(rx.camTop ? { top: true } : {}), ...(main ? { main: true } : {}) };
                if (main) whole.src = { asset: ca.id, s: 0, e: ca.duration };
              } catch {}
            }
            const camMain = Boolean(p.recCam?.main);
            if (rx.caps.length) p.recCaps = rx.caps;
            // 화면(얼굴 자리)이 바뀔 때 · 메인텍스트 글이 바뀔 때마다 클립을 나눈다 (2026-12-24 사장님: "클립이 화면 전환될 때마다 바뀌어야")
            //  1초보다 짧은 조각은 앞 클립에 붙인다 (세팅이 서서히 바뀌는 동안 생기는 토막). 문장 나누기는 그 뒤 받아쓰기가 클립 안에서
            const E = whole.src!.e;
            const gfx = rx.gfx || [];
            const ts = [...new Set([...rx.geo.map((x) => x.t), ...(rx.scr?.geo || []).map((x) => x.t), ...(rx.cue?.geo || []).map((x) => x.t), ...rx.caps.map((x) => x.t), ...gfx.map((x) => x.t), ...(rx.sw || []).filter((x) => x.k !== "cut").map((x) => x.t)])].filter((t) => t > 0.05 && t < E - 0.05).sort((x, y) => x - y);
            // 카메라(메인) 자리가 바뀌는 때는 꼭 그 시각에 자른다 — 0.3초로 묶으면 카메라만 먼저 바뀌어 모니터와 어긋난 화면이 잠깐 보였다 (2026-12-24 사장님 "살짝 나타나는 변환")
            //  나머지(자막·그림·모니터)는 0.3초보다 가까우면 묶는다
            const must = camMain ? rx.geo.filter((g, k) => k > 0 && g.t > 0.05 && g.t < E - 0.05 && (k + 1 < rx.geo.length ? rx.geo[k + 1].t : E) - g.t >= 0.04).map((g) => g.t) : [];
            const cuts: number[] = [...new Set([0, ...must])].sort((x, y) => x - y);
            const near = (t: number) => cuts.some((c) => Math.abs(c - t) < 0.3);
            for (const t of ts) if (!near(t) && E - t >= 0.3) { cuts.push(t); cuts.sort((x, y) => x - y); }
            // 클립 안에서 가장 오래 보인 자리 — 한 순간(시작 0.6초)만 보면 막 바뀌던 자리를 집었다
            const domGeo = (geoL: RecGeo[], s0: number, e0: number) => {
              let gk = -1, best = -1;
              for (let i = 0; i < geoL.length; i++) {
                const a0 = Math.max(s0, geoL[i].t), b0 = Math.min(e0, i + 1 < geoL.length ? geoL[i + 1].t : Infinity);
                if (b0 - a0 > best + 1e-6) { best = b0 - a0; gk = i; }
              }
              return best > 0 ? gk : -1;
            };
            const capAt = (t: number) => { let s0 = ""; for (const x of rx.caps) if (x.t <= t + 1e-3) s0 = x.text; return s0; };
            clips.splice(0, clips.length, ...cuts.map((s0, k) => {
              const e0 = k + 1 < cuts.length ? cuts[k + 1] : E;
              const cl: Clip = { ...whole, id: k === 0 ? whole.id : uid(), src: { ...whole.src!, s: +s0.toFixed(3), e: k + 1 < cuts.length ? +e0.toFixed(3) : E } };
              const cap = rx.caps.length ? capAt((s0 + e0) / 2) : "";
              if (cap) cl.subText = cap;
              // 카메라가 메인 — 클립마다 녹화 창의 얼굴 자리·자르기·모양 그대로 (안 보였으면 화면만 비우고 소리는 그대로)
              if (camMain) {
                const gk = domGeo(rx.geo, s0, e0);
                const ge = gk >= 0 ? rx.geo[gk] : null;
                if (!ge || ge.hide) cl.blank = true;
                else {
                  cl.box = { x: ge.x ?? 0.5, y: ge.y ?? 0.5, w: ge.w ?? 1 };
                  if (ge.crop) cl.crop = ge.crop;
                  if (ge.shape) { cl.shape = ge.shape; if (ge.shapeLine !== undefined) cl.shapeLine = ge.shapeLine; if (ge.shapeColor) cl.shapeColor = ge.shapeColor; }
                  if (ge.flipX) cl.flipX = true;
                }
              }
              return cl;
            }));
            // 얼굴 — 보통 영상 레이어로 한 번만 깐다 (2026-12-24 사장님 "그냥 일반적인 레이어와 같아야"). 자리가 같은 클립들은 레이어 하나로 잇는다.
            //  받아쓰기가 클립을 문장으로 나눠도 레이어 끝(to)은 마지막 조각으로 따라간다
            const cueTo = new Map<string, string>(); // 큐시트 자료 레이어 → 들어간 창 (그 창 바로 위 층)
            const winLayers = (key: "cam" | "scr" | "cue", asset: string, geoL: RecGeo[], name: string) => {
              // 녹화에서 실제로 보였던 시간(원본 초)만 — 자리가 같은 동안 레이어 하나, 그 안에서 잠깐 빠진 때는 숨긴다 (sync.show).
              //  클립 단위로만 깔면 사진이 바뀌며 잠깐 빠진 순간 검은 화면이 모니터를 덮었다 (2026-12-24 사장님 "잠깐씩 나오는 것")
              const clipAt = (t: number) => clips.find((c) => c.src!.s <= t + 1e-3 && t < c.src!.e - 1e-3) || (t <= clips[0].src!.s ? clips[0] : clips[clips.length - 1]);
              const layers: Layer[] = [];
              const lastByKey = new Map<string, Layer>();
              for (let gk = 0; gk < geoL.length; gk++) {
                const ge = geoL[gk];
                if (ge.hide) continue;
                const a = ge.t, b = gk + 1 < geoL.length ? geoL[gk + 1].t : E;
                if (b - a < 0.04) continue; // 바뀌는 순간 한 장면
                const { t: _t, hide: _h, to: win, ...geo } = ge;
                void _t; void _h;
                const gkey = JSON.stringify({ ...geo, to: win });
                const ca = clipAt(a), cb = clipAt(b - 0.01);
                const prev = lastByKey.get(gkey);
                // 같은 자리로 3초 안에 돌아오면 같은 레이어에 이어 붙인다 (그 사이는 숨김)
                if (prev && prev.sync?.show && a - prev.sync.show[prev.sync.show.length - 1][1] < 3) {
                  prev.sync.show.push([+a.toFixed(3), +b.toFixed(3)]);
                  prev.to = cb.id;
                  continue;
                }
                const l = { ...geo, id: uid(), type: "image", recCam: gk, recKey: key, asset, name, vs: +a.toFixed(3), sync: { a: whole.src!.asset, o: 0, show: [[+a.toFixed(3), +b.toFixed(3)]] }, muted: true, volume: 0, from: ca.id, to: cb.id, fit: "free", opacity: 1 } as Layer;
                if (win) cueTo.set(l.id, win);
                layers.push(l);
                lastByKey.set(gkey, l);
              }
              p.layers = [...(p.layers || []), ...layers];
              p.layerZ = 1;
            };
            if (p.recCam && !camMain) winLayers("cam", p.recCam.asset, rx.geo, "카메라");
            // 배경(녹화 본편 — 배경·더한 사진) — 처음부터 끝까지 맨 아래 영상 레이어 (소리는 카메라 쪽에)
            if (camMain) {
              p.layers = [...(p.layers || []), { id: uid(), type: "image", recKey: "bg", asset: a.id, name: "배경", vs: 0, sync: { a: whole.src!.asset, o: 0 }, muted: true, volume: 0, from: clips[0].id, to: clips[clips.length - 1].id, x: 0.5, y: 0.5, w: 1, fit: "free", opacity: 1, under: true } as Layer];
              p.layerZ = 1;
            }
            // 모니터·큐시트 자료 — 따로 찍은 파일로 보통 영상 레이어 (3단계, 2026-12-24). 메인 클립(녹화 본편)엔 배경·소리만 남는다
            for (const [key, name] of [["scr", "모니터"], ["cue", "큐시트 자료"]] as const) {
              const part = rx[key];
              if (!part) continue;
              try {
                const sa = await b.project.addAsset(part.item.id);
                p.assets[sa.id] = sa;
                winLayers(key, sa.id, part.geo, name);
              } catch {}
            }
            // 스위처 전환 = 트랜지션 (2026-12-24 사장님 "디졸브는 트랜지션이야") — 세팅이 바뀐 자리(rec.sw)의 클립 경계에 캡컷처럼 화면전환을 넣는다
            for (const sw of rx.sw || []) {
              if (sw.k === "cut") continue;
              const c = clips.find((x, i) => i > 0 && Math.abs(x.src!.s - sw.t) < 0.3);
              if (!c) continue;
              const type = sw.k === "dissolve" ? "fade" : sw.k === "wipe" ? "wiperight" : sw.dir === "r" ? "slideright" : sw.dir === "u" ? "slideup" : sw.dir === "d" ? "slidedown" : "slideleft";
              const h = +(Math.max(0.2, Math.min(2, sw.d || 0.5)) / 2).toFixed(3);
              c.trans = { type, a: h, b: h };
            }
            // 제목 자막·로고·글 — 녹화 창 그림 그대로 보통 사진 레이어로 (2단계, 2026-12-24). 같은 그림이 이어지는 클립들은 레이어 하나
            if (gfx.length) {
              const NAME: Record<string, string> = { head: "제목 자막", logo: "로고", txt: "글" };
              const made = new Map<string, string>(); // 그림 → 애셋
              const add: Layer[] = [];
              for (const key of ["head", "logo", "txt"]) {
                const ev = gfx.filter((x) => x.key === key);
                if (!ev.some((x) => x.url)) continue;
                const at = (t: number) => { let e: RecGfx | null = null; for (const x of ev) if (x.t <= t + 1e-3) e = x; return e; };
                let cur: Layer | null = null, curUrl = "";
                let curTx: Layer[] = [];
                for (const cl of clips) {
                  const e = at((cl.src!.s + cl.src!.e) / 2);
                  const url = e?.head ? JSON.stringify(e.head) : e?.url || "";
                  if ((cur || curTx.length) && url === curUrl) { if (cur) cur.to = cl.id; for (const l of curTx) l.to = cl.id; continue; }
                  cur = null; curTx = []; curUrl = url;
                  if (!e || !url) continue;
                  // 제목 자막 — 편집기 텍스트 레이어로 (글을 고칠 수 있게, 2026-12-24 사장님 "텍스트로 녹화해야지"). 두 줄이면 줄마다 하나
                  if (e.head) {
                    curTx = e.head.rows.map((r, ri) => ({
                      id: uid(), type: "text", recKey: key, name: ri ? "제목 자막 2" : "제목 자막", text: r.text,
                      x: +(r.x / 1920).toFixed(4), y: +(r.y / 1080).toFixed(4), size: Math.round((r.px / (1080 * 0.08)) * 100),
                      font: "Pretendard", bold: true, color: r.fg, box: true, boxColor: r.bg, boxOpacity: 1, outlineWidth: 0,
                      from: cl.id, to: cl.id, opacity: 1,
                    }) as Layer);
                    add.push(...curTx);
                    continue;
                  }
                  let asset = made.get(url);
                  if (!asset && b.lib.saveImage) {
                    try {
                      const item = await b.lib.saveImage(p.dir, url, `녹화_${NAME[key]}`);
                      const ga = await b.project.addAsset(item.id);
                      p.assets[ga.id] = ga;
                      asset = ga.id;
                      made.set(url, asset);
                    } catch {}
                  }
                  if (!asset) continue;
                  const [rx0, ry0, rw, rh] = e.rect;
                  cur = { id: uid(), type: "image", recKey: key, asset, name: NAME[key], x: +((rx0 + rw / 2) / 1920).toFixed(4), y: +((ry0 + rh / 2) / 1080).toFixed(4), w: +(rw / 1920).toFixed(4), from: cl.id, to: cl.id, fit: "free", opacity: 1 } as Layer;
                  add.push(cur);
                }
              }
              p.layers = [...(p.layers || []), ...add];
              p.layerZ = 1;
            }
            // 녹화 창 층 순서대로 (아래 → 위) — 얼굴·제목·로고·글. 뉴스 자막(메인텍스트)은 처음 그릴 때 그 순서 자리에 (newsSub putNews)
            if (rx.z?.length) {
              // 층 순서는 장면마다 다르다 (원 카메라 장면 = 얼굴이 자막 위) — 레이어가 처음 나온 때의 순서로 (2026-12-24 사장님 "자막이 카메라를 가림")
              const zt = rx.zt?.length ? rx.zt : [{ t: 0, z: rx.z }];
              const zAt = (t: number) => { let z = zt[0].z; for (const x of zt) if (x.t <= t + 1e-3) z = x.z; return z; };
              const tOf = (l: Layer) => l.sync?.show?.[0]?.[0] ?? l.vs ?? clips.find((c) => c.id === l.from)?.src?.s ?? 0;
              const zi = (l: Layer) => {
                if (!l.recKey) return -1;
                if (l.recKey === "bg") return -2; // 배경은 맨 아래
                const z = zAt(tOf(l));
                const win = cueTo.get(l.id); // 창 안에 든 큐시트 자료는 그 창 바로 위
                if (win && z.includes(win)) return z.indexOf(win) + 0.5;
                if (l.recKey === "cue" && !z.includes("cue")) return z.indexOf("scr") + 0.5; // 층 목록에 없으면 모니터 바로 위
                return z.indexOf(l.recKey);
              };
              const recLs = (p.layers || []).filter((l) => l.recKey).sort((x, y) => zi(x) - zi(y));
              // 카메라가 메인이면 녹화 창에서 (그때) 카메라보다 아래였던 것은 메인 화면 아래(under)로
              if (camMain) {
                for (const l of recLs) { if (zi(l) < zAt(tOf(l)).indexOf("cam")) l.under = true; else delete l.under; }
              }
              p.layers = [...(p.layers || []).filter((l) => !l.recKey), ...recLs];
              p.recZ = rx.z;
              if (rx.zt?.length) p.recZT = rx.zt; else delete p.recZT;
            }
            if (p.ratio === "16:9" && (rx.caps.length || rx.name)) {
              p.settings.news = { ...newsFromRec(), on: true, name: rx.name };
              // 녹화 중 디자인을 바꿨으면 — 클립마다 그때 디자인 (띠·이름표 띠·글자 모양·색·자리)
              if (rx.gst && rx.gst.length > 1) {
                const gs = rx.gst;
                const at = (t: number) => { let g = gs[0].g; for (const x of gs) if (x.t <= t + 1e-3) g = x.g; return g as Partial<NewsGfx>; };
                for (const cl of clips) {
                  const g = at(((cl.src?.s ?? 0) + (cl.src?.e ?? 0)) / 2);
                  const bd = (k: "sub" | "name") => g.band?.[k] || (g.noBand?.[k] ? "none" : "");
                  const { looks, band: _b, noBand: _nb, subLines: _sl, ...rg } = g as Partial<NewsGfx> & Record<string, unknown>;
                  void _b; void _nb; void _sl;
                  cl.newsRec = { band: bd("sub"), nameBand: bd("name"), ...(looks ? { looks: looks as Record<string, unknown> } : {}), rg };
                }
              }
              p.settings.subtitle.on = true;
            }
          }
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
  const [ratio, setRatio] = useState<Ratio>(() => webRatio("16:9" as Ratio));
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
    return webRatio(v && v.height > v.width ? "9:16" : "16:9");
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
    if (x[0]) setRatio(webRatio(x[0].height > x[0].width ? "9:16" : "16:9"));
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

/** OBS 오디오 믹서 같은 소리 막대 — 초록(-60~-20) · 노랑(-20~-9) · 빨강(-9~0) 칸이 어둡게 깔리고 소리만큼 밝게, 아래 dB 눈금 (2026-12-21 사장님) */
export function ObsBar({ level, off }: { level: number; off?: boolean }) {
  const zones: [number, number, string, string][] = [[0, 40 / 60, "#1d5c1d", "#3fd23f"], [40 / 60, 51 / 60, "#6b5c12", "#e8c51c"], [51 / 60, 1, "#6b1d1d", "#f03c3c"]];
  const lv = off ? 0 : Math.max(0, Math.min(1, level));
  return (
    <div>
      <div style={{ position: "relative", height: 9, background: "#111", borderRadius: 2, overflow: "hidden" }}>
        {zones.map(([a, b, dim, lit], i) => (
          <div key={i} style={{ position: "absolute", left: `${a * 100}%`, width: `${(b - a) * 100}%`, top: 0, bottom: 0, background: dim, opacity: off ? 0.5 : 1 }}>
            <div style={{ width: `${Math.max(0, Math.min(1, (lv - a) / (b - a))) * 100}%`, height: "100%", background: lit, transition: "width 60ms linear" }} />
          </div>
        ))}
      </div>
      <div style={{ position: "relative", height: 15, marginTop: 1 }}>
        {Array.from({ length: 13 }, (_, i) => -60 + i * 5).map((d) => {
          const x = ((d + 60) / 60) * 100;
          return (
            <span key={d} style={{ position: "absolute", left: `${x}%`, top: 0, transform: d === -60 ? "none" : d === 0 ? "translateX(-100%)" : "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: d === -60 ? "flex-start" : d === 0 ? "flex-end" : "center" }}>
              <span style={{ width: 1, height: 3, background: C.dim }} />
              <span style={{ fontSize: 9.5, lineHeight: "11px", color: C.dim, fontVariantNumeric: "tabular-nums" }}>{d}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
/** 녹화가 연 소리(분석기)로 움직이는 막대 — 이 막대만 다시 그린다 (2026-12-21) */
export function AnBar({ an, off }: { an: React.MutableRefObject<AnalyserNode | null>; off?: boolean }) {
  const [lv, setLv] = useState(0);
  useEffect(() => {
    const buf = new Float32Array(1024);
    let shown = 0;
    const t = setInterval(() => {
      const a = an.current;
      let v = 0;
      if (a) {
        a.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        v = Math.max(0, Math.min(1, (20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-6) + 60) / 60));
      }
      shown = v > shown ? v : shown * 0.7 + v * 0.3;
      setLv((p) => (Math.abs(p - shown) < 0.005 ? p : shown));
    }, 66);
    return () => clearInterval(t);
  }, [an]);
  return <ObsBar level={lv} off={off} />;
}
/** 소리 크기 — 0.0 dB(100%) 기준 dB 로 */
export const dbText = (v: number, muted: boolean) => (muted || v <= 0.001 ? "-inf dB" : `${(20 * Math.log10(v)).toFixed(1)} dB`);
/** OBS 같은 무음 단추 + 크기 막대 */
export function ObsFader({ muted, value, onMute, onVolume }: { muted: boolean; value: number; onMute: (v: boolean) => void; onVolume: (v: number) => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
      <button type="button" onClick={() => onMute(!muted)} title={muted ? "무음 (다시 누르면 소리 켜기)" : "무음"}
        style={{ width: 26, height: 24, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4, border: `1px solid ${muted ? C.danger : C.line2}`, background: muted ? "rgba(239,68,68,0.15)" : "transparent", color: muted ? C.danger : C.text, cursor: "pointer" }}>
        <Icon name={muted ? "mute" : "volume"} size={15} />
      </button>
      {/* 막대도 % 가 아니라 데시벨 — -60 dB(소리 없음) ~ 0.0 dB(그대로) ~ +6 dB (2026-12-21 사장님) */}
      <input type="range" min={-60} max={6} step={0.1} value={value <= 0.001 ? -60 : Math.max(-60, Math.min(6, 20 * Math.log10(value)))} disabled={muted}
        onChange={(e) => { const d = Number(e.target.value); onVolume(d <= -60 ? 0 : Math.min(2, Math.pow(10, d / 20))); }} onDoubleClick={() => onVolume(1)} title={`${dbText(value, muted)} · 두 번 누르면 0.0 dB`}
        style={{ flex: 1, minWidth: 0, accentColor: C.accent, opacity: muted ? 0.4 : 1 }} />
    </div>
  );
}

/** 마이크 소리 크기 막대 — 말하면 움직인다 (녹화 전·녹화 중 모두). 너무 크면 노랑·빨강 */
export function MicMeter({ deviceId, gain = 1, auto = true, obs, muted }: { deviceId: string; gain?: number; auto?: boolean; /** OBS 같은 막대만 */ obs?: boolean; muted?: boolean }) {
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
  if (obs) return <>{<ObsBar level={level} off={muted} />}{err && <div style={{ fontSize: 12, color: C.danger }}>{err}</div>}</>;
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
export type CamBox = { cx: number; cy: number; r: number; shape: "circle" | "square"; line: number; color: string; layout: "pip" | "lr" | "tb" | "news"; swap: boolean; sx: number; sy: number; sz: number; /** 반반 나누는 선 자리 (왼쪽·위에서 0.2~0.8, 끌어서 바꿈 — 2026-12-18) */ sp?: number; /** 뉴스 배치 뒷배경 — 카메라 보정 배경 id (기본 배경·"color"·"mine0"~) */ bd?: string; bdColor?: string; /** 뉴스 배치 두 창 자리·크기·자르기 (OBS처럼, 없으면 기본 자리) */ nw?: { scr: NewsItem; cam: NewsItem }; /** 뉴스 창 모서리 둥글기 (캔버스 px, 기본 0 = 방송처럼 각지게) */ nr?: number; /** 아래 띠 뒷배경 (없으면 위와 같게) */ bd2?: string; bd2Color?: string; /** 배경 숨김 — 위·아래 배경 대신 검정 (소스 줄 눈, 2026-12-21 사장님) */ bgOff?: boolean; /** 위 배경·아래 배경 자리 (레이어처럼 옮기고 크기, 없으면 위 = 전체 · 아래 = 창 아래 띠) · 아래 배경 숨김 (2026-12-21 사장님) */ bgR?: NewsItem; bg2R?: NewsItem; bg2Off?: boolean; /** 위·아래 배경 사이 그러데이션 넓이 (캔버스 px, 0·없음 = 딱 나뉨, 2026-12-21 사장님) */ bgFade?: number; /** 뉴스 방송 그래픽 (로고·헤드라인·이름표·자막) */ gfx?: NewsGfx; /** 화면 비율 — "9:16" 이면 쇼츠·릴스 세로(1080×1920), 없으면 16:9 */ ar?: "9:16"; /** 카메라 확대 1~3 · 확대할 때 기준 자리(0~1) — 기본·좌우 반반 (2026-12-18 사장님) */ cz?: number; kx?: number; ky?: number };
/** 뉴스 창 하나 — 원본 전체가 놓일 왼쪽 위(x, y)·높이(h, 캔버스 px, 넓이는 원본 비율로), 자르기 c = 왼쪽·위·오른쪽·아래 (원본 비율 0~1) */
/** 기본·좌우 반반 배치 — 뉴스 그래픽 중 아래 자막 띠만 (대본 ## 자막을 따라, 2026-12-18 사장님 "자막과 화면에 똑같이") */
/** 뉴스 배치가 아닐 때(화면만·카메라만·기본·좌우 반반) — 로고·윗 자막(헤드라인)·아래 자막 (이름표는 뉴스에만). 아래 자막은 [직접 쓰기]·[대본 따라가기] 대로 (대본에 ## 가 있으면 그 글) */
// 2026-12-18 사장님 "기본·화면·카메라에서도 아래 자막" — ## 가 없어도 뉴스와 같이 [직접 쓰기]·[대본 따라가기] 대로 나온다 (끄기·[아래 자막] 체크로만 숨김)
const lite = (g: NewsGfx | undefined, script: string): NewsGfx => ({ ...(g || {}), subMode: hasCapCues(script) && g?.subMode !== "text" ? "script" : g?.subMode, off: { logo: g?.off?.logo, head: g?.off?.head, sub: g?.off?.sub, txt: g?.off?.txt, name: g?.off?.name } }); // 이름표 끄기도 지킨다 (2026-12-22 사장님 "이름표 없음인데 없어지지 않아")
const subOnly = (g?: NewsGfx): NewsGfx => ({ ...(g || {}), subMode: "script", off: { logo: true, head: true, name: true, txt: true, sub: g?.off?.sub }, pos: g?.pos?.sub ? { sub: g.pos.sub } : {} });
/* ── 쇼츠·릴스 세로 9:16 (1080×1920) — 자동 배치 (2026-12-18 사장님 "자동으로 쇼츠 릴스 비율에 맞게")
   위 약 160px(제목·검색)·아래 약 420px(설명·단추)·오른쪽 약 130px(좋아요 단추)는 앱 화면이 가리니 피한다
   화면만: 흐린 배경 + 자료를 가운데 / 카메라만: 꽉 채움 / 화면+카메라: 카메라 꽉 채움 + 자료 카드를 위쪽에 / 자막: 가운데 아래(가리지 않는 자리) */
export const V_W = 1080, V_H = 1920;
/** 9:16 녹화 — 당분간 "준비중" (2026-12-18 사장님). true 로 바꾸면 단추·세로 녹화가 켜진다 */
const SHOW_916 = true; // 2026-12-20 사장님: 세팅마다 16:9 · 9:16 고르기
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
export type NewsItem = { x: number; y: number; h: number; c: [number, number, number, number]; /** 가로 늘림 배율 — Shift+변 끌기로 한쪽만 늘린 것 (없으면 1, OBS처럼 2026-12-21 사장님) */ sx?: number; /** 창마다 모양·선 — 모서리(캔버스 px, 540 = 동그라미)·선 두께·선 색 (없으면 전체 값, 2026-12-21 사장님) */ r?: number; lw?: number; lc?: string; /** 좌우·상하 반전 (모니터 창, 카메라는 카메라 보정에서) */ fh?: boolean; fv?: boolean; /** [원]을 누르기 전 자르기 — [원래대로]로 돌아가려고 */ oc?: [number, number, number, number]; /** 저장할 때의 원본 비율 — 바뀌면(카메라↔사진 등) 창 틀은 그대로 두고 다시 꽉 채운다 */ a?: number };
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
    const keep = (it: NewsItem, a: number): NewsItem => (it.a && Math.abs(it.a - a) > 0.02 ? { ...coverItem(newsWin(it, it.a).win, a), a, ...winSty(it) } : { ...it, a });
    return { scr: keep(b.nw.scr, as), cam: keep(b.nw.cam, ac) };
  }
  const H = NEWS_BOT - NEWS_TOP;
  const L: Rect = [0, NEWS_TOP, NEWS_SPLIT, H], Rr: Rect = [NEWS_SPLIT, NEWS_TOP, 1920 - NEWS_SPLIT, H];
  const cv = (R: Rect, a: number): NewsItem => ({ ...coverItem(R, a), a });
  return b.swap ? { scr: cv(Rr, as), cam: cv(L, ac) } : { scr: cv(L, as), cam: cv(Rr, ac) };
};
/** 뉴스 창 → 원본 전체 자리(full)·잘린 뒤 보이는 창(win). a = 원본 넓이/높이 */
export const newsWin = (it: NewsItem, a: number): { full: Rect; win: Rect } => {
  const W = it.h * a * (it.sx ?? 1), [l, t, r, bm] = it.c;
  return { full: [it.x, it.y, W, it.h], win: [it.x + l * W, it.y + t * it.h, (1 - l - r) * W, (1 - t - bm) * it.h] };
};
/** 아래 띠가 시작하는 자리 — 두 창 중 더 아래 변 (창을 옮기면 따라간다) */
export const newsBandTop = (a: Rect, b: Rect) => Math.min(1080, Math.max(a[1] + a[3], b[1] + b[3]));
const rect4 = (v: unknown): Rect | undefined => (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && isFinite(n)) && v[2] > 4 && v[3] > 4 ? (v as Rect) : undefined);
/** 아래 배경 자리 — 없으면 두 창 아래 띠, 띠가 없으면(창이 화면 끝까지) 아래 반 (2026-12-21 사장님) */
/** 배경 레이어 틀(보이는 자리) — 이미지처럼 옮기고·크기·자르기·안쪽 옮기기 (2026-12-21 사장님) */
const bgWin = (it: NewsItem) => newsWin(it, it.a ?? 16 / 9).win;
export const bg2Rect = (b: CamBox, by: number): Rect => (b.bg2R ? bgWin(b.bg2R) : null) || (1080 - by >= 54 ? [0, by, 1920, 1080 - by] : [0, 540, 1920, 540]);
/** 위 배경 자리 — 없으면 화면 전체, 아래 배경이 따로 있으면 그 위까지 (위·아래로 나뉘게, 2026-12-21 사장님) */
export const bgRect = (b: CamBox, by = 1080): Rect => (b.bgR ? bgWin(b.bgR) : null) || (b.bd2 && !b.bg2Off ? [0, 0, 1920, Math.max(10, bg2Rect(b, by)[1])] : [0, 0, 1920, 1080]);
/** 창 틀(win)은 그대로, 원본(it.x·y·h)만 바뀐 것 → 창을 꽉 채우게 맞추고 자르기를 다시 셈 (빈 곳 없게) */
export const fitInWin = (it: NewsItem, a: number, win: Rect): NewsItem => {
  const s = it.sx ?? 1, h = Math.max(it.h, win[3], win[2] / (a * s)), W = h * a * s;
  const x = Math.min(win[0], Math.max(win[0] + win[2] - W, it.x));
  const y = Math.min(win[1], Math.max(win[1] + win[3] - h, it.y));
  return { x, y, h, ...(it.sx ? { sx: it.sx } : {}), c: [(win[0] - x) / W, (win[1] - y) / h, (x + W - win[0] - win[2]) / W, (y + h - win[1] - win[3]) / h] };
};
/** Ctrl+끌기 — 창 틀(win)은 그대로, 안의 화면만 옮긴다. 화면이 창보다 크면 빈 곳 없게, 창보다 작거나 같으면(안 자른 모니터 등) 창 안에서 자유롭게 (2026-12-21 사장님) */
export const panInWin = (it: NewsItem, a: number, win: Rect, dx: number, dy: number): NewsItem => {
  const W = it.h * a * (it.sx ?? 1), H = it.h;
  const ax = (p: number, size: number, w0: number, wl: number) => (size > wl + 0.5 ? Math.min(w0, Math.max(w0 + wl - size, p)) : Math.min(w0 + wl - Math.min(size, wl) * 0.1, Math.max(w0 - size + Math.min(size, wl) * 0.1, p)));
  const x = ax(it.x + dx, W, win[0], win[2]), y = ax(it.y + dy, H, win[1], win[3]);
  return { ...it, x, y, c: [(win[0] - x) / W, (win[1] - y) / H, (x + W - win[0] - win[2]) / W, (y + H - win[1] - win[3]) / H] };
};
/** 창(R) 안에 원본(비율 a)이 다 들어가게 — 가운데, 남는 곳은 빈 곳(자르기 음수) */
export const containItem = (R: Rect, a: number): NewsItem => {
  const h = Math.min(R[3], R[2] / a), W = h * a;
  const x = R[0] + (R[2] - W) / 2, y = R[1] + (R[3] - h) / 2;
  return { x, y, h, c: [(R[0] - x) / W, (R[1] - y) / h, (x + W - R[0] - R[2]) / W, (y + h - R[1] - R[3]) / h] };
};
/** 창(R) 안에 원본(비율 a)이 다 들어가는 크기로 틀을 줄인다 — 틀 = 화면, 안에 빈 곳 없음 (OBS처럼, 2026-12-21 사장님) */
export const fitBoxItem = (R: Rect, a: number): NewsItem => {
  const h = Math.min(R[3], R[2] / a), W = h * a;
  return { x: R[0] + (R[2] - W) / 2, y: R[1] + (R[3] - h) / 2, h, c: [0, 0, 0, 0] };
};
/** 창 모양·선만 골라 내기 — 안의 화면 자리를 새로 놓을 때 모양·선은 그대로 두려고 */
export const winSty = (it?: NewsItem): Pick<NewsItem, "r" | "lw" | "lc" | "fh" | "fv"> => (it ? { ...(it.r !== undefined ? { r: it.r } : {}), ...(it.lw !== undefined ? { lw: it.lw } : {}), ...(it.lc ? { lc: it.lc } : {}), ...(it.fh ? { fh: true } : {}), ...(it.fv ? { fv: true } : {}) } : {});
/** 반전 — 원본 자리(full) 가운데를 축으로 뒤집기 (녹화) */
const flipCtx = (g: CanvasRenderingContext2D, it: NewsItem | undefined, full: Rect) => {
  if (!it?.fh && !it?.fv) return false;
  const cx = full[0] + full[2] / 2, cy = full[1] + full[3] / 2;
  g.save(); g.translate(cx, cy); g.scale(it.fh ? -1 : 1, it.fv ? -1 : 1); g.translate(-cx, -cy);
  return true;
};
/** OBS처럼 빈 곳 회색 빗금 */
const HATCH = "repeating-linear-gradient(-45deg, #7a7a7a 0 10px, #3c3c3c 10px 20px)";
const vidAsp = (v?: HTMLVideoElement | null) => (v && v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9);
const okItem = (v: unknown): NewsItem | null => {
  const o = v as NewsItem;
  if (!o || ![o.x, o.y, o.h].every((n) => typeof n === "number" && isFinite(n)) || !Array.isArray(o.c) || o.c.length !== 4 || !o.c.every((n) => typeof n === "number" && isFinite(n))) return null;
  const c = o.c.map((n) => Math.min(0.95, Math.max(-5, n))) as NewsItem["c"]; // 음수 = 창 안 빈 곳 (Ctrl+끌기로 안쪽을 옮긴 것)
  if (c[0] + c[2] > 0.95) c[2] = 0.95 - c[0];
  if (c[1] + c[3] > 0.95) c[3] = 0.95 - c[1];
  return { x: Math.min(6000, Math.max(-6000, o.x)), y: Math.min(6000, Math.max(-6000, o.y)), h: Math.min(5000, Math.max(30, o.h)), c, ...(typeof o.a === "number" && isFinite(o.a) && o.a > 0.1 && o.a < 10 ? { a: o.a } : {}), ...(typeof o.sx === "number" && isFinite(o.sx) && o.sx > 0.05 && o.sx < 20 && Math.abs(o.sx - 1) > 0.001 ? { sx: o.sx } : {}), ...(typeof o.r === "number" && isFinite(o.r) ? { r: Math.round(Math.min(540, Math.max(0, o.r))) } : {}), ...(typeof o.lw === "number" && isFinite(o.lw) ? { lw: Math.round(Math.min(30, Math.max(0, o.lw))) } : {}), ...(typeof o.lc === "string" && /^#[0-9a-f]{6}$/i.test(o.lc) ? { lc: o.lc } : {}), ...(o.fh === true ? { fh: true } : {}), ...(o.fv === true ? { fv: true } : {}), ...(Array.isArray(o.oc) && o.oc.length === 4 && o.oc.every((n) => typeof n === "number" && isFinite(n)) ? { oc: o.oc } : {}) };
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
    nr: typeof b.nr === "number" && isFinite(b.nr) ? Math.round(Math.min(540, Math.max(0, b.nr))) : 0, // 540 = 동그라미(창이 정사각이면 원, 아니면 알약 모양)
    bd2: typeof b.bd2 === "string" && b.bd2 && !b.bd2.startsWith("mine") ? b.bd2 : undefined,
    bd2Color: typeof b.bd2Color === "string" && /^#[0-9a-f]{6}$/i.test(b.bd2Color) ? b.bd2Color : undefined,
    bgOff: b.bgOff === true || undefined,
    bgR: okItem(b.bgR) || undefined, bg2R: okItem(b.bg2R) || undefined, bg2Off: b.bg2Off === true || undefined, bgFade: typeof b.bgFade === "number" && isFinite(b.bgFade) ? Math.round(Math.min(600, Math.max(0, b.bgFade))) : undefined,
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
      {!can && <div style={{ marginTop: 10, fontSize: 13.5, color: C.danger }}>앱을 새 버전으로 업데이트하면 쓸 수 있어요.</div>}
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
export type LiveHandoff = { at: number; tpl: "news" | "pip" | "lr" | "cam"; files: { slot: number; file: File; credit?: string }[]; bg?: string };
// 녹화 창 장면 목록 (OBS 장면처럼, 2026-12-20 사장님) — 처음엔 장면 1 화면 · 장면 2 카메라 · 장면 3 화면 + 카메라, 더하고 빼고 순서를 바꿀 수 있다
type RecMode = "screen" | "camera" | "both";
/** 스위처 전환 — 컷 · 디졸브 · 밀어내기 · 와이프 (2026-12-24 사장님) */
type SwK = "cut" | "dissolve" | "push" | "wipe";
type SwTr = { k: SwK; d: number; dir: "l" | "r" | "u" | "d" };
type SwLog = { t: number; k: SwK; d: number; dir?: SwTr["dir"] };
const SW_KINDS: [SwK, string][] = [["cut", "컷"], ["dissolve", "디졸브"], ["push", "밀어내기"], ["wipe", "와이프"]];
const SW_DURS = [0.3, 0.5, 1];
type RecScene = { id: string; name: string; mode: RecMode; src?: string; cam?: string; hideScr?: boolean; hideCam?: boolean; scrName?: string; camName?: string; camFirst?: boolean; /** 화면 + 카메라 배치 (세팅마다, 2026-12-20) */ layout?: SceneLayout; /** 화면 비율 — 9:16 쇼츠·릴스, 없으면 16:9 (세팅마다, 2026-12-20) */ ar?: "9:16"; /** 영역 그리기로 만든 레이아웃 1·2… (2026-12-20 사장님) */ slots?: RecSlot[]; /** [레이아웃] 칸 줄 순서 (끌어서 바꿈, 목록에만) */ order?: string[]; /** 창·카메라·자막 자리 (세팅마다 — 영역 그리기·끌기) */ arr?: RecArr; /** 큐시트 자료 자리 (없으면 모니터 캡쳐 자리) · 숨김 · 뺌 (2026-12-20 사장님) */ cueR?: Rect; cueHide?: boolean; cueOff?: boolean; /** 채우기 — 창 안을 어떻게 채우나 (없음 = 잘라서 채우기, 2026-12-21 사장님) */ fit?: { scr?: FillMode; cam?: FillMode }; /** 화면 3에 넣을 것 — 없음/"cue" = 큐시트 자료, "cam" = 카메라, 모니터 id, 파일 id (2026-12-21 사장님) */ cueSrc?: string; /** 큐시트 적용 — 모니터·카메라 창 안에 큐시트 번호(#1·#2…)마다 넣은 사진 (2026-12-21 사장님) */ cueTo?: "scr" | "cam"; /** 큐시트 사진 효과 — 움직임 없음 · 전환 바로 (없으면 자동 · 서서히, 2026-12-21 사장님) */ cueFx?: { mv?: "none"; tr?: "cut" }; /** [소스 선택] 줄 순서 = 앞뒤 순서 (위가 앞, 2026-12-20 사장님) */ layers?: string[]; /** 잠근 소스 — 미리보기에서 끌어도 안 움직임 (포토샵처럼, 2026-12-21 사장님) */ lock?: string[]; /** 뉴스 배치로 만든 좌우 반반·작은 원 — 창 기능(채우기·변환·테두리…)이 다 되게 (2026-12-21 사장님) */ look?: "lr" | "pip"; /** [지금 설정 저장]으로 둔 이 세팅의 내 기본값 — [저장한 설정으로 초기화] (2026-12-21 사장님) */ saved?: RecScene; /** [소스 추가]로 얹은 사진·동영상 레이어 — 모니터·카메라는 그대로 (2026-12-21 사장님) */ media?: MediaL[] };
/** 사진·동영상 레이어 하나 — 파일(fid)은 이 창이 열려 있는 동안만, 자리(it)는 세팅에 남는다 */
type MediaL = { id: string; fid: string; name: string; kind: "image" | "video" | "cam" | "scr"; it: NewsItem; hide?: boolean; /** 카메라·모니터를 하나 더 — 장치 id (2026-12-21 사장님: 소스는 겹쳐도 더할 수 있게) */ dev?: string };
const liveM = (m: MediaL) => m.kind === "cam" || m.kind === "scr";
/** 레이아웃 N — 그린 네모 하나. put(넣은 것)이 있으면 자리는 그 소스의 자리, 없으면 빈 틀(녹화엔 안 찍힘) */
type SlotPut = "scr" | "cam" | GKey;
type RecSlot = { id: string; name: string; rect: Rect; /** 지금 이 자리에 보이는 것 */ put?: SlotPut; /** 넣어 둔 것들 — 이 중 하나를 골라 보이기 (2026-12-20 사장님) */ items?: SlotPut[] };
const SLOT_PUTS = ["scr", "cam", "head", "sub", "logo", "name", "txt"];
const okSlots = (v: unknown): RecSlot[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out = v.filter((x) => x && typeof x.id === "string" && Array.isArray(x.rect) && x.rect.length === 4 && x.rect.every((n: unknown) => typeof n === "number" && isFinite(n)))
    .map((x) => ({ id: x.id as string, name: String(x.name || "레이아웃").slice(0, 40), rect: x.rect as Rect, put: SLOT_PUTS.includes(x.put) ? x.put : undefined, items: Array.isArray(x.items) ? (x.items as unknown[]).filter((k): k is SlotPut => typeof k === "string" && SLOT_PUTS.includes(k)) : undefined }));
  return out.length ? out : undefined;
};
type RecArr = { nw?: { scr: NewsItem; cam: NewsItem }; pos?: Partial<Record<GKey, { x: number; y: number; s: number; c?: [number, number, number, number] }>>; cx?: number; cy?: number; r?: number; /** 레이어 숨김·배경 자리 — 세팅마다 따로 (2026-12-21 사장님) */ off?: Partial<Record<GKey, boolean>>; bgOff?: boolean; bg2Off?: boolean; bgR?: NewsItem; bg2R?: NewsItem; /** 배경 그림·아래 배경("" = 없음)·그러데이션 — 세팅마다 (2026-12-21 사장님) */ bd?: string; bdColor?: string; bd2?: string; bd2Color?: string; bgFade?: number; /** 자막 디자인(글자 모양·배경·줄 수·색) — 세팅마다 (2026-12-21 사장님 "세팅마다 다 달라야") */ gst?: Partial<NewsGfx> };
const GST_KEYS = ["looks", "band", "noBand", "headLines", "subLines", "cols", "color"] as const;
/** 자막 디자인만 골라 내기 (글은 모든 세팅이 같이) */
const pickG = (g?: NewsGfx): Partial<NewsGfx> => { const o: Record<string, unknown> = {}; for (const k of GST_KEYS) if (g?.[k] !== undefined) o[k] = g[k]; return o as Partial<NewsGfx>; };
const okArr = (v: unknown): RecArr | undefined => {
  const a = v as RecArr;
  if (!a || typeof a !== "object") return undefined;
  const num = (n: unknown) => (typeof n === "number" && isFinite(n) ? n : undefined);
  const sc = a.nw ? okItem(a.nw.scr) : null, cm = a.nw ? okItem(a.nw.cam) : null;
  const pos: RecArr["pos"] = {};
  for (const k of ["logo", "head", "name", "sub", "txt"] as GKey[]) {
    const q = a.pos?.[k];
    if (q && [q.x, q.y, q.s].every((n) => num(n) !== undefined)) pos[k] = { x: q.x, y: q.y, s: Math.min(5, Math.max(0.2, q.s)), c: okCrop(q.c) };
  }
  let off: RecArr["off"];
  if (a.off && typeof a.off === "object") { off = {}; for (const k of ["logo", "head", "name", "sub", "txt"] as GKey[]) if (typeof a.off[k] === "boolean") off[k] = a.off[k]; }
  const r4 = (v: unknown): Rect | undefined => (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && isFinite(n)) ? (v as Rect) : undefined);
  return { nw: sc && cm ? { scr: sc, cam: cm } : undefined, pos, cx: num(a.cx), cy: num(a.cy), r: num(a.r), off, bgOff: typeof a.bgOff === "boolean" ? a.bgOff : undefined, bg2Off: typeof a.bg2Off === "boolean" ? a.bg2Off : undefined, bgR: okItem(a.bgR) || undefined, bg2R: okItem(a.bg2R) || undefined,
    bd: typeof a.bd === "string" && a.bd && !a.bd.startsWith("mine") ? a.bd.slice(0, 40) : undefined, bdColor: typeof a.bdColor === "string" && /^#[0-9a-f]{6}$/i.test(a.bdColor) ? a.bdColor : undefined,
    bd2: typeof a.bd2 === "string" && !a.bd2.startsWith("mine") ? a.bd2.slice(0, 40) : undefined, bd2Color: typeof a.bd2Color === "string" && /^#[0-9a-f]{6}$/i.test(a.bd2Color) ? a.bd2Color : undefined,
    bgFade: typeof a.bgFade === "number" && isFinite(a.bgFade) ? Math.round(Math.min(600, Math.max(0, a.bgFade))) : undefined,
    gst: a.gst && typeof a.gst === "object" ? pickG(okGfx(a.gst)) : undefined };
};
type SceneLayout = "pip" | "lr" | "tb" | "news";
const LAYOUT_NAME: Record<SceneLayout, string> = { pip: "기본", lr: "좌우 반반", tb: "위아래", news: "뉴스" };
const okLayout = (v: unknown): SceneLayout | undefined => (typeof v === "string" && v in LAYOUT_NAME ? (v as SceneLayout) : undefined);
/** 장면에 그 소스(화면·카메라)가 들어 있나 */
const sceneHas = (s: RecScene, k: "scr" | "cam") => (k === "scr" ? s.mode !== "camera" : s.mode !== "screen");
/** 실제로 녹화할 방식 — 눈을 끈 소스는 뺀다 (둘 다 끌 수는 없음) */
const sceneEff = (s: RecScene): RecMode => {
  if (s.mode === "both" && s.layout === "news") return "both"; // 뉴스 배치는 숨겨도 배치 그대로 — 그 창만 안 그림 (2026-12-21 사장님)
  const a = sceneHas(s, "scr") && !s.hideScr, c = sceneHas(s, "cam") && !s.hideCam;
  return a && c ? "both" : c ? "camera" : "screen";
};
const SCENE_KEY = "gsv-rec-scenes";
/** 녹화 창 아래 판 [자막 · 배치] 칸 — 숨김 (2026-12-20 사장님). 다시 보이려면 true */
const SHOW_CAP_DOCK: boolean = false;
const SCENE_MODES: [RecMode, string][] = [["screen", "모니터"], ["camera", "카메라"], ["both", "모니터 + 카메라"]];
const sceneModeName = (m: RecMode) => SCENE_MODES.find((x) => x[0] === m)![1];
type FillMode = "contain" | "blur";
const GFX_KEYS: GKey[] = ["logo", "head", "name", "sub", "txt"];
const okFill = (v: unknown): FillMode | undefined => (v === "contain" || v === "blur" ? v : undefined);
const FILL_NAMES: [FillMode | "cover", string][] = [["contain", "비율 유지하며 채우기"], ["cover", "잘라서 채우기"], ["blur", "흐린 배경으로 채우기"]];
/** 세팅마다 처음 모양 — [초기값] (s1~s5 는 처음 다섯, 더한 세팅은 화면) */
/** 좌우 반반·작은 원을 뉴스 배치 창 둘로 — 모니터·카메라 창 기능이 다 된다 (2026-12-21 사장님) */
const mvName = (m: string) => ({ in: "줌인", out: "줌아웃", right: "오른쪽", left: "왼쪽", down: "아래로", none: "멈춤" } as Record<string, string>)[m] || m;
const presetNw = (look: "lr" | "pip"): { scr: NewsItem; cam: NewsItem } =>
  look === "lr"
    ? { scr: { ...coverItem([0, 0, 960, 1080], 16 / 9), a: 16 / 9 }, cam: { ...coverItem([960, 0, 960, 1080], 16 / 9), a: 16 / 9 } }
    : { scr: { ...coverItem([0, 0, 1920, 1080], 16 / 9), a: 16 / 9 }, cam: { ...coverItem([CAM_DEFAULT.cx - CAM_DEFAULT.r, CAM_DEFAULT.cy - CAM_DEFAULT.r, CAM_DEFAULT.r * 2, CAM_DEFAULT.r * 2], 16 / 9), a: 16 / 9, r: 540, lw: 6, lc: "#ffffff" } };
const lookName = (s: { look?: "lr" | "pip"; layout?: SceneLayout }) => (s.look === "lr" ? "좌우 반반" : s.look === "pip" ? "작은 원" : LAYOUT_NAME[s.layout || "pip"]);
const SCENE_DEFAULT: Record<string, { mode: RecMode; layout?: SceneLayout; look?: "lr" | "pip" }> = { s1: { mode: "screen" }, s2: { mode: "camera" }, s3: { mode: "both", layout: "news" }, /* 세팅 3 = 뉴스: 왼쪽 모니터 · 오른쪽 카메라 (2026-12-21 사장님) */ s4: { mode: "both", layout: "news", look: "lr" }, s5: { mode: "both", layout: "news", look: "pip" }, /* 세팅 4 = 좌우 반반 · 세팅 5 = 작은 원 (처음 설정처럼, 2026-12-21 사장님) */ slr: { mode: "both", layout: "lr" }, snews: { mode: "both", layout: "news" } };
const okMedia = (v: unknown): MediaL[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out: MediaL[] = [];
  for (const m of v.slice(0, 30) as MediaL[]) {
    const it = m && okItem(m.it);
    if (it && typeof m.id === "string" && typeof m.fid === "string" && ["image", "video", "cam", "scr"].includes(m.kind)) out.push({ id: m.id.slice(0, 40), fid: m.fid, name: String(m.name || "").slice(0, 80), kind: m.kind, it, hide: m.hide === true || undefined, dev: typeof m.dev === "string" ? m.dev.slice(0, 300) : undefined });
  }
  return out.length ? out : undefined;
};
/** 저장된 세팅 하나를 믿을 수 있는 값으로 */
const okScene = (s: RecScene): RecScene => ({ id: s.id, name: String(s.name || "세팅").replace(/^장면 (\d+)$/, "세팅 $1").slice(0, 40) /* 칸 이름이 [세팅]으로 바뀜 (2026-12-20) */, mode: s.mode, src: typeof s.src === "string" ? s.src : undefined, cam: typeof s.cam === "string" ? s.cam : undefined, hideScr: s.hideScr === true || undefined, hideCam: s.hideCam === true || undefined,
        scrName: typeof s.scrName === "string" && s.scrName ? s.scrName.slice(0, 40) : undefined, camName: typeof s.camName === "string" && s.camName ? s.camName.slice(0, 40) : undefined, camFirst: s.camFirst === true || undefined, ar: s.ar === "9:16" ? ("9:16" as const) : undefined, cueR: Array.isArray(s.cueR) && s.cueR.length === 4 && s.cueR.every((n) => typeof n === "number" && isFinite(n)) ? (s.cueR as Rect) : undefined, cueHide: s.cueHide === true || undefined, cueOff: typeof s.cueOff === "boolean" ? s.cueOff : undefined, fit: s.fit && typeof s.fit === "object" ? { scr: okFill(s.fit.scr), cam: okFill(s.fit.cam) } : undefined, cueSrc: typeof s.cueSrc === "string" && s.cueSrc && s.cueSrc !== "cue" && !s.cueSrc.startsWith("file:") ? s.cueSrc.slice(0, 200) : undefined, cueTo: s.cueTo === "scr" ? s.cueTo : undefined, /* 카메라 큐시트 적용은 없앰 (2026-12-24) — 예전 값은 꺼진 채로 */ cueFx: s.cueFx && (s.cueFx.mv === "none" || s.cueFx.tr === "cut") ? { mv: s.cueFx.mv === "none" ? ("none" as const) : undefined, tr: s.cueFx.tr === "cut" ? ("cut" as const) : undefined } : undefined, layers: Array.isArray(s.layers) ? s.layers.filter((x): x is string => typeof x === "string").slice(0, 30) : undefined, lock: Array.isArray(s.lock) ? s.lock.filter((x): x is string => typeof x === "string").slice(0, 30) : undefined, slots: okSlots(s.slots), order: Array.isArray(s.order) ? s.order.filter((x: unknown) => typeof x === "string").slice(0, 60) : undefined, layout: okLayout(s.layout), look: s.look === "lr" || s.look === "pip" ? s.look : undefined, arr: okArr(s.arr), media: okMedia(s.media) });
function loadScenes(): { list: RecScene[]; cur: string } {
  try {
    const o = JSON.parse(localStorage.getItem(SCENE_KEY) || "null") as { list?: RecScene[]; cur?: string } | null;
    const list = (Array.isArray(o?.list) ? o!.list : [])
      .filter((s) => s && typeof s.id === "string" && SCENE_MODES.some((m) => m[0] === s.mode))
      .map((s) => ({ ...okScene(s), saved: s.saved && typeof s.saved === "object" && SCENE_MODES.some((m) => m[0] === s.saved!.mode) ? okScene({ ...s.saved, id: s.id, name: s.name }) : undefined }));
    // 배치가 세팅으로 들어오기 전 목록 — 화면 + 카메라는 기본, 좌우 반반·뉴스 세팅을 더한다 (2026-12-20 사장님)
    if (list.length && !list.some((s) => s.layout)) {
      list.forEach((s) => { if (s.mode === "both") s.layout = "pip"; });
      const names = new Set(list.map((s) => s.name));
      let k = list.length + 1;
      for (const lay of ["lr", "news"] as const) {
        while (names.has(`세팅 ${k}`)) k++;
        names.add(`세팅 ${k}`);
        list.push({ id: `s${lay}`, name: `세팅 ${k}`, mode: "both", layout: lay } as (typeof list)[number]);
      }
    }
    // 한 번만 — 세팅 4 = 좌우 반반, 세팅 5 = 작은 원 (처음 설정처럼, 2026-12-21 사장님)
    let cur = o?.cur;
    if (list.length && !localStorage.getItem("gsv:scnFix1221")) {
      localStorage.setItem("gsv:scnFix1221", "1");
      const put = (id: "s4" | "s5", name: string, layout: SceneLayout, arr?: RecArr) => {
        const i = list.findIndex((x) => x.name === name);
        const old = i >= 0 ? list[i] : undefined;
        const n = { id, name, mode: "both" as RecMode, layout, src: old?.src, cam: old?.cam, arr } as (typeof list)[number];
        if (old && cur === old.id) cur = id;
        const j = list.findIndex((x) => x.id === id);
        if (j >= 0 && j !== i) list.splice(j, 1);
        const k = list.findIndex((x) => x.name === name);
        if (k >= 0) list[k] = n;
        else { const after = list.findIndex((x) => x.name === (id === "s4" ? "세팅 3" : "세팅 4")); list.splice(after >= 0 ? after + 1 : list.length, 0, n); }
      };
      put("s4", "세팅 4", "lr");
      put("s5", "세팅 5", "pip", { cx: CAM_DEFAULT.cx, cy: CAM_DEFAULT.cy, r: CAM_DEFAULT.r });
    }
    // 한 번만 — 세팅 4·5 를 뉴스 배치 창으로 (모든 창 기능, 2026-12-21 사장님)
    // 한 번만 — 세팅 1~5 를 초기세팅으로 (모니터 · 카메라 · 뉴스 · 좌우 반반 · 작은 원, 2026-12-21 사장님)
    if (list.length && !localStorage.getItem("gsv:reset1221")) {
      localStorage.setItem("gsv:reset1221", "1");
      localStorage.setItem("gsv:s4lr1221", "1");
      for (let k = 1; k <= 5; k++) {
        const i = list.findIndex((q) => q.name === `세팅 ${k}`);
        const d = SCENE_DEFAULT[`s${k}`];
        if (i < 0 || !d) continue;
        const x = list[i];
        list[i] = { id: x.id, name: x.name, mode: d.mode, layout: d.layout, look: d.look, src: x.src, cam: x.cam, saved: x.saved,
          arr: { nw: d.look ? presetNw(d.look) : undefined, pos: {}, off: {}, bgOff: false, bg2Off: false, bd2: "", bgFade: 0 } };
      }
    }
    // 한 번만 — 모니터 창을 1920×1080 에 딱 맞게 (모니터만 = 화면 전체, 작은 원 = 화면 전체, 좌우 반반 = 왼쪽 반). 예전에 끌거나 자른 값 지움 (2026-12-21 사장님)
    if (list.length && !localStorage.getItem("gsv:fit1221")) {
      localStorage.setItem("gsv:fit1221", "1");
      for (const x of list) {
        if (x.mode === "screen") x.arr = { ...(x.arr || {}), nw: undefined };
        else if (x.mode === "both" && x.look) x.arr = { ...(x.arr || {}), nw: { scr: presetNw(x.look).scr, cam: x.arr?.nw?.cam || presetNw(x.look).cam } };
      }
    }
    // 한 번만 — 세팅 4 가 카메라만으로 바뀐 것을 좌우 반반으로 되돌림 (2026-12-21 사장님)
    if (list.length && !localStorage.getItem("gsv:s4lr1221")) {
      localStorage.setItem("gsv:s4lr1221", "1");
      const x = list.find((q) => q.name === "세팅 4");
      if (x && !(x.mode === "both" && x.look === "lr")) Object.assign(x, { mode: "both" as RecMode, layout: "news" as SceneLayout, look: "lr" as const, hideScr: undefined, hideCam: undefined, arr: { ...(x.arr || {}), nw: presetNw("lr") } });
    }
    if (list.length && !localStorage.getItem("gsv:scnFix1221b")) {
      localStorage.setItem("gsv:scnFix1221b", "1");
      for (const [name, look] of [["세팅 4", "lr"], ["세팅 5", "pip"]] as const) {
        const x = list.find((s) => s.name === name);
        if (x && x.mode === "both" && x.layout === look) Object.assign(x, { layout: "news" as SceneLayout, look, arr: { ...(x.arr || {}), nw: presetNw(look) } });
      }
    }
    // 한 번만 — 세팅 1~5 를 다시 처음 설정대로 (모니터 · 카메라 · 뉴스 · 좌우 반반 · 작은 원 — 카메라·배치·자리). 고른 모니터·카메라, 자막 디자인, 저장한 설정, 넣은 사진·동영상은 그대로 (2026-12-21 사장님 "세팅마다 원래 설정대로")
    if (list.length && !localStorage.getItem("gsv:reset1221c")) {
      localStorage.setItem("gsv:reset1221c", "1");
      for (let k = 1; k <= 5; k++) {
        const i = list.findIndex((q) => q.name === `세팅 ${k}`);
        const d = SCENE_DEFAULT[`s${k}`];
        if (i < 0 || !d) continue;
        const x = list[i];
        list[i] = { id: x.id, name: x.name, mode: d.mode, layout: d.layout, look: d.look, src: x.src, cam: x.cam, saved: x.saved, media: x.media,
          arr: { nw: d.look ? presetNw(d.look) : undefined, pos: {}, off: {}, bgOff: false, bg2Off: false, bd2: "", bgFade: 0, gst: x.arr?.gst,
            ...(d.look === "pip" ? { cx: CAM_DEFAULT.cx, cy: CAM_DEFAULT.cy, r: CAM_DEFAULT.r } : {}) } };
      }
    }
    // 한 번 더 — 위 문제로 섞인 세팅 1~5 배치를 처음대로 (2026-12-21)
    if (list.length && !localStorage.getItem("gsv:reset1221d")) {
      localStorage.setItem("gsv:reset1221d", "1");
      for (let k = 1; k <= 5; k++) {
        const i = list.findIndex((q) => q.name === `세팅 ${k}`);
        const d = SCENE_DEFAULT[`s${k}`];
        if (i < 0 || !d) continue;
        const x = list[i];
        list[i] = { id: x.id, name: x.name, mode: d.mode, layout: d.layout, look: d.look, src: x.src, cam: x.cam, saved: x.saved, media: x.media,
          arr: { nw: d.look ? presetNw(d.look) : undefined, pos: {}, off: {}, bgOff: false, bg2Off: false, bd2: "", bgFade: 0, gst: x.arr?.gst,
            ...(d.look === "pip" ? { cx: CAM_DEFAULT.cx, cy: CAM_DEFAULT.cy, r: CAM_DEFAULT.r } : {}) } };
      }
    }
    if (list.length) return { list, cur: cur && list.some((s) => s.id === cur) ? cur : list[0].id };
  } catch {}
  return {
    list: [
      { id: "s1", name: "세팅 1", mode: "screen" }, { id: "s2", name: "세팅 2", mode: "camera" },
      { id: "s3", name: "세팅 3", mode: "both", layout: "news" }, { id: "s4", name: "세팅 4", mode: "both", layout: "news", look: "lr", arr: { nw: presetNw("lr") } }, { id: "s5", name: "세팅 5", mode: "both", layout: "news", look: "pip", arr: { nw: presetNw("pip") } },
    ],
    cur: "s1",
  };
}

export function RecordFlow({ onCancel, onRecorded }: { onCancel: () => void; onRecorded: (item: LibItem, script?: string) => void }) {
  const b = videoBridge()!;
  const [pr, setPr] = useState<Prompter>(() => loadPrompter()); // 프롬프터 대본·글자·빠르기 (다음 녹화 때도 그대로)
  const prTextRef = useRef(pr.text); // 뉴스 헤드라인 (대본 #·## 줄) — 녹화 그리기에서
  prTextRef.current = pr.text;
  const prCpsRef = useRef(pr.cps);
  prCpsRef.current = pr.cps;
  // 자막 [대본 따라가기] — 프롬프터와 같은 때 시작해 1초에 cps 글자씩 대본을 나아간다 (프롬프터 창은 그대로, 2026-12-18)
  const capRef = useRef({ start: 0, pos: 0, last: 0, hold: false }); // hold = 프롬프터 없이 큐시트 칸을 눌러 고정
  const capReset = (start: number) => (capRef.current = { start, pos: 0, last: 0, hold: false });
  // 프롬프터 창이 알려 주는 지금 읽는 줄 — 있으면 이것을 따라간다 (멈춤·뒤로·빠르기 모두 맞게)
  const prPosRef = useRef<{ line: number; f: number; at: number } | null>(null);
  useEffect(() => b.record.onPrompterPos?.((o) => (prPosRef.current = { line: Number(o.line) || 0, f: Number(o.f) || 0, at: Date.now() })), [b]);
  /** 녹화·미리 읽기 중 큐시트 칸을 누르면 — 프롬프터를 그 줄로 (자막·자료가 따라 바뀜, 2026-12-21 사장님) */
  // 프롬프터를 꺼 두었으면 — 누른 칸에 멈춰 둔다 (다음 칸을 누를 때까지, 2026-12-21 사장님 "프롬프터 꺼도 큐시트 선택되게")
  const cueGoto = (line: number) => {
    setScrHold(false); // clip 을 누르면 그 자리부터 다시 큐시트대로
    b.record.prompterGoto?.(line);
    prPosRef.current = { line, f: 0, at: Date.now() };
    const li = scriptLines(prTextRef.current)[line], c = capRef.current, now = Date.now();
    capRef.current = { start: c.start && c.start <= now ? c.start : now, pos: li ? li.at : c.pos, last: now, hold: !prOpenRef.current };
    setCapTick((v) => v + 1);
  };
  /** 프롬프터를 끄고 녹화하는 중 — clip 을 누르면 그 clip 이 바로 나오고, 나오는 clip 을 다시 누르면 원래 화면 (2026-12-23 사장님) */
  const cueManGo = (n: number, keep = false) => {
    setScrHold(false);
    const on = n > 0 && (keep || cueMan !== n) ? n : -1;
    setCueMan(on);
    const id = on > 0 ? cueItemOf(on) : "";
    const cq = on > 0 ? scriptCues(prTextRef.current).find((c) => c.kind === "media" && c.n === on) : undefined;
    cueTrRef.current = cq?.tr;
    if (!id || !isFileSrc(id)) { motionRef.current = null; return; }
    const kind: Move = cueFxRef.current?.mv === "none" ? "none" : (cq?.mv && moveOf(cq.mv)) || "in";
    motionRef.current = { id, kind, t0: performance.now(), dur: 8 };
  };
  const mediaLine = (n: number) => scriptCues(prTextRef.current).find((c) => c.kind === "media" && c.n === n)?.line;
  /** 지금 읽는 자리 — 줄(빈 줄 뺀 줄 번호)·대본 글자 자리. 프롬프터가 알려 주면 그것, 아니면 빠르기로 셈 */
  const posNow = (): { line: number; ch: number } => {
    const text = prTextRef.current;
    const L = scriptLines(text);
    const pp = prPosRef.current;
    // 프롬프터가 떠 있으면 늘 프롬프터 자리 그대로 — 멈춰 있어 알림이 없어도 혼자 흘러가지 않게 (2026-12-21 사장님 "완전히 싱크")
    if (pp && prOpenRef.current) {
      const li = L[pp.line];
      return { line: pp.line, ch: li ? li.at + pp.f * li.t.length : text.length };
    }
    const c = capRef.current, now = Date.now();
    if (!c.start || now < c.start) {
      c.pos = 0;
      c.last = 0;
    } else {
      if (c.last && !c.hold) c.pos += (prCpsRef.current * (now - c.last)) / 1000;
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
  // 큐시트 자료 (2026-12-21 사장님 — 단순하게) — 모니터와 따로인 자료 칸 하나. 번호에 사진·동영상이 있으면 뜨고, 없으면 사라진다
  const [cueN, setCueN] = useState(-1); // 프롬프터가 지금 지난 번호 (0 = 숨김)
  const [cuePrev, setCuePrev] = useState(-1); // 녹화 전 미리보기로 고른 번호
  const [cueMan, setCueMan] = useState(-1); // 프롬프터 없이 녹화할 때 손으로 고른 번호 (2026-12-23 사장님)
  const [srcCue, setSrcCue] = useState(false); // [소스 선택]에서 큐시트 자료를 고름
  const cueMediaRef = useRef<string>("");
  const motionRef = useRef<(RecMotion & { id: string }) | null>(null); // 지금 자료 사진의 움직임
  const cueFxRef = useRef<{ mv?: "none"; tr?: "cut" } | undefined>(undefined); // 지금 세팅의 큐시트 사진 효과 (켜기·끄기)
  const cueTrRef = useRef<Trans | undefined>(undefined); // 지금 번호의 전환 — 큐시트 clip 에서 "바로"
  useEffect(() => {
    if (!prOpen) {
      cueMediaRef.current = "";
      setCueN(-1);
      return;
    }
    const t = setInterval(() => {
      const sp = mediaSpanAt(prTextRef.current, posNow().line);
      if (!sp) return;
      const n = sp.n;
      // 이제 디스플레이는 그대로 두고 [큐시트 자료] 자리만 바꾼다 (2026-12-20 사장님)
      const id = n === 0 ? "" : cueItemOf(n);
      const key = `${n}:${id}:${sp.line}`;
      if (key === cueMediaRef.current) return;
      cueMediaRef.current = key;
      setCueN(n);
      if (!id || !isFileSrc(id)) { motionRef.current = null; return; }
      // 사진 움직임 — 그 자료가 머무는 동안(글자 수 ÷ 프롬프터 빠르기). 자동이면 번호마다 번갈아 (2026-12-18)
      const AUTO: Move[] = ["in", "right", "out", "left", "in", "down"];
      cueTrRef.current = sp.tr; // clip 마다 전환 (큐시트에서 정함)
      // 움직임 끄기면 모두 가만히, 켜면 큐시트에서 정한 대로 (없으면 자동) (2026-12-21 사장님)
      const kind = cueFxRef.current?.mv === "none" ? "none" : sp.mv || AUTO[(n + AUTO.length - 1) % AUTO.length];
      motionRef.current = { id, kind, t0: performance.now(), dur: Math.max(3, sp.chars / Math.max(1, prCpsRef.current)) };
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
  // 장면 목록 (OBS처럼, 2026-12-20 사장님) — 장면마다 방식·녹화할 화면·카메라를 기억, 이 PC에 저장
  const [scn, setScn] = useState(loadScenes);
  const scnRef = useRef(scn);
  scnRef.current = scn;
  const curScene = scn.list.find((s) => s.id === scn.cur) || scn.list[0];
  // 「레이아웃 N」 칸은 안 씀 — 가운데 [소스 선택]에서 소스를 고르고 오른쪽 [레이아웃]에서 그 자리를 정함 (2026-12-20 사장님)
  const scnSlots: RecSlot[] = [];
  const [sceneRen, setSceneRen] = useState(""); // 이름 고치는 장면 id (두 번 누르기)
  // 소스 목록 (OBS처럼) — 고른 줄, [＋] 메뉴, 아래 속성 칸 열림
  const [srcSel, setSrcSel] = useState<"scr" | "cam">("scr");
  const [srcRen, setSrcRen] = useState<"" | "scr" | "cam">("");
  const [srcGfx, setSrcGfx] = useState<GKey | null>(null);
  // 영역 그리기 (2026-12-20 사장님) — 미리보기에 빨간 네모를 그리고 거기에 넣을 것을 고른다
  const [drawOn, setDrawOn] = useState(false);
  const [drawRect, setDrawRect] = useState<Rect | null>(null); // 끄는 중
  const [drawMenu, setDrawMenu] = useState<Rect | null>(null); // 다 그림 — 넣을 것 고르기
  // Ctrl+Z — 넣을 것을 고르기 전이면 그린 네모부터 지운다 (넣은 뒤엔 화면 배치 되돌리기로)
  const drawUndo = useRef<() => boolean>(() => false);
  // 줄 끌어서 순서 바꾸기 — 세팅 목록·레이아웃 목록 (2026-12-20 사장님)
  const [dragK, setDragK] = useState<{ g: string; k: string } | null>(null);
  const [dropAt, setDropAt] = useState<{ g: string; k: string; after: boolean } | null>(null);
  const moveIn = <T,>(arr: T[], id: (x: T) => string, from: string, to: string, after: boolean): T[] => {
    const a = arr.filter((x) => id(x) !== from), it = arr.find((x) => id(x) === from);
    const j = a.findIndex((x) => id(x) === to);
    if (!it || j < 0) return arr;
    a.splice(after ? j + 1 : j, 0, it);
    return a;
  };
  const dnd = (g: string, k: string, drop: (from: string, to: string, after: boolean) => void, horiz = false) => {
    if (phase !== "setup") return {};
    const isAfter = (e: React.DragEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); return horiz ? e.clientX > b.left + b.width / 2 : e.clientY > b.top + b.height / 2; };
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent<HTMLElement>) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", k); setDragK({ g, k }); },
      onDragEnd: () => { setDragK(null); setDropAt(null); },
      onDragOver: (e: React.DragEvent<HTMLElement>) => { if (!dragK || dragK.g !== g) return; e.preventDefault(); const after = isAfter(e); if (dropAt?.k !== k || dropAt.after !== after) setDropAt({ g, k, after }); },
      onDrop: (e: React.DragEvent<HTMLElement>) => { if (!dragK || dragK.g !== g) return; e.preventDefault(); if (dragK.k !== k) drop(dragK.k, k, isAfter(e)); setDragK(null); setDropAt(null); },
    };
  };
  /** 끌어 놓을 자리 표시 — 파란 줄 */
  const dropMark = (g: string, k: string, horiz = false): React.CSSProperties => {
    if (!dropAt || dropAt.g !== g || dropAt.k !== k || dragK?.k === k) return dragK?.g === g && dragK.k === k ? { opacity: 0.45 } : {};
    const c = "#3b82f6";
    return { boxShadow: horiz ? `inset ${dropAt.after ? -3 : 3}px 0 0 ${c}` : `inset 0 ${dropAt.after ? -2 : 2}px 0 ${c}` };
  };
  const dropScene = (from: string, to: string, after: boolean) => setScn((o) => ({ ...o, list: moveIn(o.list, (x) => x.id, from, to, after) }));
  const rowKeys = useRef<string[]>([]); // [레이아웃] 칸에 지금 보이는 줄 순서
  const setOrder = (keys: string[]) => { const id = curScene.id; setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === id ? { ...x, layers: keys.filter((k) => !k.startsWith("slot:")) } : x)) })); };
  const dropRow = (from: string, to: string, after: boolean) => setOrder(moveIn(rowKeys.current, (x) => x, from, to, after));
  const [slotSel, setSlotSel] = useState<string | null>(null);
  // Ctrl + 누르기 — 포토샵처럼 여러 개 함께 고르기 (줄 키: slot:id · scr · cam · bg · 자막 키) (2026-12-20 사장님)
  const [multi, setMulti] = useState<string[]>([]);
  useEffect(() => { setMulti([]); }, [curScene.id]);
  const toggleMulti = (key: string, prim: string) => { if (key === prim) return; setMulti((m) => (m.includes(key) ? m.filter((x) => x !== key) : [...m, key])); }; // 고른 [레이아웃 N]
  const [slotRen, setSlotRen] = useState("");
  const lastSlot = useRef(""); // 방금 그린 레이아웃 — Ctrl+Z 로 지우기
  useEffect(() => { setSlotSel(null); setSlotRen(""); lastSlot.current = ""; }, [curScene.id]);
  /** 지금 세팅의 레이아웃 목록 바꾸기 (다른 바꾸기와 겹쳐도 안 잃게 함수로) */
  const setSlots = (fn: (l: RecSlot[]) => RecSlot[]) => {
    const id = curScene.id;
    setScn((o) => ({ ...o, list: o.list.map((x) => { if (x.id !== id) return x; const n = fn(x.slots || []); return { ...x, slots: n.length ? n : undefined }; }) }));
  };
  drawUndo.current = () => {
    if (drawMenu) { setDrawMenu(null); return true; }
    const id = lastSlot.current;
    if (!id || !scnSlots.some((x) => x.id === id && !x.put)) return false;
    lastSlot.current = "";
    setSlots((l) => l.filter((x) => x.id !== id));
    setSlotSel(null);
    return true;
  };
  const [mSel, setMSel] = useState<string | null>(null); // 고른 사진·동영상 레이어 ("m:id")
  const mEls = useRef<Record<string, HTMLImageElement | HTMLVideoElement>>({}); // 미리보기 그림 — 녹화도 이것을 그린다
  const mediaRef = useRef<MediaL[]>([]);
  const [bgK, setBgK] = useState<"bg" | "bg2">("bg"); // 고른 배경 레이어 — 위 배경·아래 배경
  const [srcBg, setSrcBg] = useState(false); // [장면 목록]의 배경 줄을 골랐나 (화면 + 카메라일 때만) // 소스 목록에서 고른 자막·로고 줄 (2026-12-20 사장님 — 자막도 소스 목록에) // 이름 고치는 소스 (두 번 누르기)
  const [srcMenu, setSrcMenu] = useState(false);
  // 세팅 저장 — 바뀔 때마다가 아니라 멈춘 뒤 0.4초에 한 번 (닫을 때는 바로) (2026-12-21)
  const scnSave = useRef<{ t: ReturnType<typeof setTimeout> | null; v: typeof scn }>({ t: null, v: scn });
  useEffect(() => {
    const s = scnSave.current;
    s.v = scn;
    if (s.t) clearTimeout(s.t);
    s.t = setTimeout(() => { s.t = null; try { localStorage.setItem(SCENE_KEY, JSON.stringify(s.v)); } catch {} }, 400);
  }, [scn]);
  useEffect(() => () => { const s = scnSave.current; if (s.t) { clearTimeout(s.t); try { localStorage.setItem(SCENE_KEY, JSON.stringify(s.v)); } catch {} } }, []);
  const [mode, setMode] = useState<RecMode>(() => sceneEff(curScene));
  const fadeCv = useRef<HTMLCanvasElement | null>(null);
  const fadeKey = useRef(""); // 위·아래 배경 그러데이션 그리는 곳
  const hideRef = useRef({ scr: false, cam: false }); // 녹화 그리기에서 — 숨긴 창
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
  // 공실뉴스studio 큐시트에서 열었으면 — 여기서 넣고·바꾸고·뺀 번호 자료를 그 프로젝트에도 저장 (2026-12-21 사장님 "다시 켜면 이전으로 돌아가")
  const liveSaveRef = useRef<((slot: number, file: File | null) => Promise<boolean> | void) | undefined>(undefined);
  const liveTextRef = useRef<((text: string) => void) | undefined>(undefined); // 고친 자막 → 큐시트 프로젝트 (2026-12-21)
  // 큐시트 제목·메인텍스트 고치기 — 목록에서 ✎ (2026-12-21 사장님 "메인텍스트하고 제목자막 다 수정가능하게")
  const [capEdit, setCapEdit] = useState<{ k: string; line: number; v: string[] } | null>(null);
  const saveCapEdit = () => {
    const e = capEdit;
    setCapEdit(null);
    if (!e) return;
    setPr((p) => {
      const L = scriptLines(p.text);
      let text = p.text;
      // 뒤 줄부터 바꿔야 앞 줄 자리가 안 밀린다
      for (let j = e.v.length - 1; j >= 0; j--) {
        const l = L[e.line + j];
        if (!l) continue;
        const pre = /^##\s*/.test(l.t) ? "## " : "# ";
        const v = e.v[j].trim() || (pre === "## " ? "-" : "");
        if (!v) continue;
        text = text.slice(0, l.at) + pre + v + text.slice(l.at + l.t.length);
      }
      if (text === p.text) return p;
      const n = { ...p, text };
      savePrompter(n);
      liveTextRef.current?.(text);
      return n;
    });
  };
  const savesRef = useRef<Promise<boolean>[]>([]); // 아직 끝나지 않았을 수 있는 저장들 — [저장] 단추가 기다린다
  const [saveMsg, setSaveMsg] = useState("");
  const liveSave = (slot: number | undefined, file: File | null) => {
    if (!slot || !liveSaveRef.current) return;
    const r = liveSaveRef.current(slot, file);
    if (r) savesRef.current.push(r);
    setSaveMsg("");
  };
  /** [저장] — 넣고·바꾸고·뺀 자료가 프로젝트에 다 들어갔는지 기다려 알린다 */
  const saveNow = async () => {
    setSaveMsg("저장 중…");
    const r = await Promise.all(savesRef.current);
    savesRef.current = [];
    setSaveMsg(r.every(Boolean) ? "프로젝트에 저장했어요 ✓" : "저장하지 못한 자료가 있어요 — 다시 넣어 주세요");
  };
  recFilesRef.current = recFiles;
  /** 큐시트 번호 → 보여 줄 것 (고른 카메라·모니터, 아니면 그 번호의 사진·동영상) */
  const cueItemOf = (n: number) => recFilesRef.current.find((f) => f.slot === n)?.id || "";
  const recPickTo = useRef<"scr" | "cue" | "x3" | "layer">("scr"); // [사진·동영상 넣기]를 어디서 눌렀나
  // [라이브대본] ④ 녹화하기로 열렸으면 — 그 화면구성·자료(번호 그대로)를 받는다 (2026-12-18)
  useEffect(() => {
    const G = globalThis as { __gsvLive?: LiveHandoff; __gsvLiveSave?: (slot: number, file: File | null) => void; __gsvLiveText?: (text: string) => void };
    const L = G.__gsvLive;
    const sv = G.__gsvLiveSave;
    const st = G.__gsvLiveText;
    delete G.__gsvLive;
    delete G.__gsvLiveSave;
    delete G.__gsvLiveText;
    if (!L || Date.now() - L.at > 10 * 60 * 1000) return;
    liveSaveRef.current = sv;
    liveTextRef.current = st;
    if (L.tpl === "cam") setMode("camera");
    else {
      setMode("both");
      const cb = camBoxRef.current;
      setCamBox({ ...cb, layout: L.tpl, nw: L.tpl === "news" ? cb.nw : undefined, bd: L.bg ? L.bg : cb.bd, gfx: L.tpl === "news" ? okGfx({ ...(cb.gfx || {}), subMode: "script" }) : cb.gfx });
    }
    const fs: RecFile[] = [];
    for (const x of L.files) {
      const r = recFileOf(x.file);
      if (r) fs.push({ ...r, slot: x.slot, credit: x.credit });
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
      if (sound && phase !== "setup") await b.record.choose(monOf(id)).catch(() => {}); // 작은 녹화 막대·프롬프터는 첫 모니터에 (미리보기 땐 고른 화면을 건드리지 않게)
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
  // 처음 카메라 — 지금 세팅이 카메라를 쓰면 그 세팅 것, 아니면(화면만) 진짜 카메라. 화면만 세팅에 남은 옛 사진(캐릭터)을 처음에 들고 오지 않게 (2026-12-21 사장님 "세팅2 처음에만 캐릭터")
  const [cam, setCam] = useState(() => (curScene.mode !== "screen" && curScene.cam) || scn.list.find((s) => s.mode !== "screen" && s.cam && !isCamPhoto(s.cam))?.cam || "");
  // 지금 장면이 고른 화면·카메라를 기억 (사진·동영상 자료는 이 창에서만이라 모니터만). 방식이 바뀌면(라이브대본 등) 그 방식의 첫 장면으로
  useEffect(() => {
    setScn((o) => {
      const s = o.list.find((x) => x.id === o.cur);
      if (!s) return o;
      if (sceneEff(s) !== mode) {
        const lay = camBoxRef.current.layout;
        const m = o.list.find((x) => sceneEff(x) === mode && (mode !== "both" || (x.layout || "pip") === lay)) || o.list.find((x) => sceneEff(x) === mode);
        return m ? { ...o, cur: m.id } : o;
      }
      const src = mode !== "camera" && source && !isFileSrc(source) ? source : s.src;
      const c = mode !== "screen" && cam ? cam : s.cam;
      return src === s.src && c === s.cam ? o : { ...o, list: o.list.map((x) => (x.id === s.id ? { ...x, src, cam: c } : x)) };
    });
  }, [mode, source, cam]);
  const [camFxNow] = useCamFx(); // 좌우 반전 단추 (카메라 보정 설정과 같이 저장)
  const [fxOpen, setFxOpen] = useState(false);
  const [fxOff, setFxOff] = useState<[number, number]>([0, 0]); // 보정 창을 끌어 옮긴 만큼 (가운데에서) // [카메라 보정] 창 — 카메라 줄 오른쪽 단추 (2026-12-21 사장님)
  // 카메라 대신 쓸 사진 (프로필 사진 등 — 이 PC에 저장)
  const [camPhotos, setCamPhotos] = useState<CamPhoto[]>(() => getCamPhotos());
  // 지운 사진을 카메라로 고른 채 남아 있으면(세팅에 저장된 것 등) 진짜 카메라로 — "카메라를 열지 못했어요 (Error)" 고침 (2026-12-21)
  useEffect(() => {
    if (isCamPhoto(cam) && !camPhotos[Number(cam.slice(6))]) setCam(cams[0]?.deviceId ?? "");
    // 카메라가 "기본"(빈칸)으로 남으면 — 윈도우 기본 카메라는 얼굴 인식용일 수 있어 "Could not start video source" 가 난다. 고른 진짜 카메라로 (2026-12-21)
    else if (!cam && cams.length && mode !== "screen") setCam(pickCam(cams));
  }, [cam, camPhotos, cams]);
  const addPhotoCam = (onPick: (id: string) => void = setCam) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try {
        const i = await addCamPhotoFile(f);
        setCamPhotos(getCamPhotos());
        onPick(`photo:${i}`);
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
  // 화면 배치·창 자리·카메라 자리·자막 자리는 세팅마다 (2026-12-20 사장님 — 영역 그리기). 바뀌면 지금 세팅에 기억
  // 창을 처음 열 때는 거꾸로 — 지금 세팅의 자리로 맞춘다 (맞춰질 때까지는 기억하지 않음)
  const arrKey = (b: CamBox) => JSON.stringify([b.layout, b.nw || null, b.gfx?.pos || null, b.cx, b.cy, b.r, b.gfx?.off || null, Boolean(b.bgOff), Boolean(b.bg2Off), b.bgR || null, b.bg2R || null, b.bd || null, b.bdColor || null, b.bd2 || null, b.bd2Color || null, b.bgFade || 0, pickG(b.gfx)]);
  const withArr = (b: CamBox, sc: RecScene): CamBox => {
    const lay = sc.mode === "both" ? sc.layout || "pip" : b.layout;
    const a = sc.arr;
    // 숨김·배경 자리도 세팅마다 따로 — 저장 안 된 예전 세팅은 지금 값 그대로 한 번 받는다 (2026-12-21 사장님)
    return a ? { ...b, layout: lay, nw: a.nw, cx: a.cx ?? b.cx, cy: a.cy ?? b.cy, r: a.r ?? b.r, bgOff: (a.bgOff ?? b.bgOff) || undefined, bg2Off: (a.bg2Off ?? b.bg2Off) || undefined, bgR: a.off ? a.bgR : b.bgR, bg2R: a.off ? a.bg2R : b.bg2R, bd: a.bd ?? b.bd, bdColor: a.bdColor ?? b.bdColor, bd2: a.bd2 !== undefined ? a.bd2 || undefined : b.bd2, bd2Color: a.bd2Color ?? b.bd2Color, bgFade: a.bgFade !== undefined ? a.bgFade || undefined : b.bgFade, gfx: { ...(b.gfx || {}), ...(a.gst ? { looks: undefined, band: undefined, noBand: undefined, headLines: undefined, subLines: undefined, cols: undefined, color: undefined, ...a.gst } : {}), pos: a.pos || {}, off: a.off ?? b.gfx?.off } } : { ...b, layout: lay };
  };
  const arrWant = useRef<string | null>(null);
  const arrFirst = useRef(true);
  const arrNow = arrKey(camBox);
  useEffect(() => {
    if (arrFirst.current) {
      arrFirst.current = false;
      const s0 = scnRef.current.list.find((x) => x.id === scnRef.current.cur);
      const t = s0 ? withArr(camBoxRef.current, s0) : null;
      if (t && arrKey(t) !== arrNow) {
        arrWant.current = arrKey(t);
        setCamBox(t);
        return;
      }
    }
    if (arrWant.current) {
      if (arrNow !== arrWant.current) return;
      arrWant.current = null;
    }
    setScn((o) => {
      const sc = o.list.find((x) => x.id === o.cur);
      if (!sc) return o;
      const b = camBoxRef.current;
      const n: RecScene = { ...sc, arr: { nw: b.nw, pos: b.gfx?.pos, cx: b.cx, cy: b.cy, r: b.r, off: b.gfx?.off || {}, bgOff: Boolean(b.bgOff), bg2Off: Boolean(b.bg2Off), bgR: b.bgR, bg2R: b.bg2R, bd: b.bd, bdColor: b.bdColor, bd2: b.bd2 || "", bd2Color: b.bd2Color, bgFade: b.bgFade || 0, gst: pickG(b.gfx) }, ...(sc.mode === "both" ? { layout: b.layout } : {}) };
      return JSON.stringify(n) === JSON.stringify(sc) ? o : { ...o, list: o.list.map((x) => (x.id === sc.id ? n : x)) };
    });
  }, [arrNow, scn.cur]);
  // 되돌리기 (Ctrl+Z · 다시 Ctrl+Shift+Z / Ctrl+Y — 사장님 2026-12-18). 끌기처럼 잇달아 바뀌는 것은 한 번으로 (0.5초 넘게 쉬면 새 단계)
  const undoRef = useRef<{ back: CamBox[]; fwd: CamBox[]; at: number }>({ back: [], fwd: [], at: 0 });
  // 가볍게 (2026-12-21 사장님) — 끌 때 화면은 1프레임에 한 번만 다시 그리고, 저장은 손을 멈춘 뒤 한 번
  const cbPend = useRef<{ raf: number; save: ReturnType<typeof setTimeout> | null }>({ raf: 0, save: null });
  const flushCamBoxSave = () => {
    const p = cbPend.current;
    if (p.save) { clearTimeout(p.save); p.save = null; try { localStorage.setItem("gsv:camBox", JSON.stringify(camBoxRef.current)); } catch {} }
  };
  const applyCamBox = (n: CamBox) => {
    camBoxRef.current = n;
    const p = cbPend.current;
    // 화면 상태는 바로 바꾼다 — 한 프레임 늦추면 세팅을 바꿀 때 앞 세팅 배치가 덮어써졌다 (2026-12-21 세팅 5가 좌우 반반이 된 문제). 끌기는 브라우저가 이미 프레임마다 묶어 준다
    setCamBoxState(n);
    if (p.save) clearTimeout(p.save);
    p.save = setTimeout(() => { p.save = null; try { localStorage.setItem("gsv:camBox", JSON.stringify(camBoxRef.current)); } catch {} }, 400);
  };
  useEffect(() => () => { cancelAnimationFrame(cbPend.current.raf); flushCamBoxSave(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
  const delFn = useRef<() => boolean>(() => false);
  const fillRef = useRef<RecScene["fit"]>(undefined); // 녹화 그리기가 쓰는 채우기
  // Ctrl+Z / Ctrl+Shift+Z·Ctrl+Y — 화면 배치 되돌리기 (글 칸에서 누르면 글 되돌리기 그대로)
  useEffect(() => {
    const w = stage.current?.ownerDocument.defaultView || window;
    const onKey = (e: KeyboardEvent) => {
      // Delete · Backspace — 미리보기·목록에서 고른 것 지우기 (2026-12-21 사장님). 글 칸에서는 글 지우기 그대로
      if ((e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = e.target as HTMLElement | null;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (delFn.current()) e.preventDefault();
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      // 한글 입력 상태면 e.key 가 "ㅋ"·"ㅛ"로 와서 안 먹었다 — 자판 자리(e.code)로 (2026-12-18)
      const k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName))) {
        if (t.tagName !== "INPUT" || !["range", "color", "button", "checkbox", "radio"].includes((t as HTMLInputElement).type)) return;
      }
      e.preventDefault();
      if (k === "z" && !e.shiftKey && drawUndo.current()) return; // 영역 그리기 — 고르기 전 네모 지우기
      undoFn.current(k === "y" || e.shiftKey);
    };
    w.addEventListener("keydown", onKey);
    return () => w.removeEventListener("keydown", onKey);
  }, []);
  // 오른쪽 프롬프터 넓이 — 경계를 끌어서 바꾸고, 다음에 열 때도 그대로 (2026-12-19 배치 바꿈: 예전 왼쪽 설정 줄 넓이)
  const LEFT_W = 360;
  const [leftW, setLeftW] = useState(() => {
    try {
      const v = Number(localStorage.getItem("gsv:recPrW"));
      return v >= 300 && v <= 700 ? v : LEFT_W;
    } catch {
      return LEFT_W;
    }
  });
  const saveLeftW = (w: number) => {
    setLeftW(w);
    try {
      localStorage.setItem("gsv:recPrW", String(w));
    } catch {}
  };
  // 아래 판 네 칸(장면 목록·소스 목록·자막·판서) 넓이 — 칸 사이 경계를 끌어서, 두 번 누르면 처음대로 (2026-12-20 사장님, 이 PC에 저장)
  const DOCK_W = [0.7, 0.9, 1.4, 1]; // 장면 목록 · 소스 목록 · 소스 선택 · 판서
  const [dockW, setDockW] = useState<number[]>(() => {
    try {
      const a = JSON.parse(localStorage.getItem("gsv:recDockW2") || "null");
      if (Array.isArray(a) && a.length === 4 && a.every((x) => typeof x === "number" && x > 0.2 && x < 5)) return a;
    } catch {}
    return DOCK_W;
  });
  const saveDockW = (w: number[]) => {
    setDockW(w);
    try {
      localStorage.setItem("gsv:recDockW2", JSON.stringify(w));
    } catch {}
  };
  // 미리보기에서 누른 것 = [소스 선택]에서 고른 줄 (2026-12-21 사장님)
  const selSrc = (k: "scr" | "cam") => { setSlotSel(null); setSrcCue(false); setSrcSel(k); setSrcGfx(null); setSrcBg(false); };
  const selGfx = (k: GKey) => { setSlotSel(null); setSrcCue(false); setSrcGfx(k); setSrcBg(false); };
  // 자막 텍스트 칸 — 제목 자막·메인텍스트·텍스트를 고르면 오른쪽 칸 위에 편집기와 같은 텍스트 칸이 덮인다 (녹화 중에도, 2026-12-21 사장님)
  const [txtPart, setTxtPart] = useState<PartKey>("sub");
  // 프리셋 — 사장님이 직접 넣어 두는 제목·자막 글 (추가·삭제, 이 PC에 저장) (2026-12-21 사장님)
  type SubPre = { t: string; t2?: string; n?: string };
  const [gPre, setGPre] = useState<{ head: string[][]; sub: SubPre[] }>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("gsv:gfxPresets") || "null");
      const s = (x: unknown) => (typeof x === "string" ? x : undefined);
      return {
        head: Array.isArray(v?.head) ? v.head.filter(Array.isArray) : [],
        sub: Array.isArray(v?.sub) ? v.sub.map((x: unknown) => (typeof x === "string" ? { t: x } : x && typeof x === "object" && s((x as SubPre).t) !== undefined ? { t: (x as SubPre).t, t2: s((x as SubPre).t2), n: s((x as SubPre).n) } : null)).filter(Boolean) : [],
      };
    } catch { return { head: [], sub: [] }; }
  });
  const saveGPre = (n: { head: string[][]; sub: SubPre[] }) => { setGPre(n); try { localStorage.setItem("gsv:gfxPresets", JSON.stringify(n)); } catch {} };
  const [preOpen, setPreOpen] = useState<{ head?: boolean; sub?: boolean }>({});
  // 큐시트 칸을 누르면 그 자막을 미리보기에 (대본 줄 번호, 2026-12-21 사장님)
  const [cuePick, setCuePick] = useState<{ head?: number; sub?: number }>({});
  // [녹화할 화면]을 고르면 큐시트 자료 대신 그 화면을 — clip 을 누르면 다시 큐시트대로 (2026-12-21 사장님)
  const [scrHold, setScrHold] = useState(false);
  /** 녹화 전 큐시트 칸을 누르면 — 그 clip 의 제목 자막·메인텍스트·모니터(자료)를 함께 (2026-12-21 사장님) */
  const cuePickAt = (line: number) => {
    const text = prTextRef.current, L = scriptLines(text);
    let t = line;
    while (L[t + 1]?.t.startsWith("#")) t++; // clip 머리 줄(# 제목 · ## 자막 · #NN 자료) 끝까지 — 그 clip 에서 모두 정해진 자리
    setCuePick({ head: t, sub: t });
    setScrHold(false);
    const m = mediaSpanAt(text, t);
    setCuePrev(m ? m.n : -1);
  };
  const [preNew, setPreNew] = useState<{ a: string; b: string; n?: string } | null>(null);
  const [txtFocus, setTxtFocus] = useState(0);
  const openTxt = (k: GKey, part?: PartKey) => { selGfx(k); setGSel(k); if (part) setTxtPart(part); setTxtFocus((n) => n + 1); };
  const txtK = srcGfx === "head" || srcGfx === "sub" || srcGfx === "txt" ? srcGfx : srcGfx === "name" ? "sub" : null; // 이름표는 메인텍스트 칸에서
  const lookFonts = [...new Set(Object.values(camBox.gfx?.looks || {}).map((l) => l?.font).filter(Boolean) as string[])].join("|");
  useEffect(() => {
    if (!lookFonts) return;
    let live = true;
    Promise.all(lookFonts.split("|").map((f) => loadFont(f).catch(() => {}))).then(() => { if (live) setLogoVer((v) => v + 1); }); // 글꼴을 받으면 다시 그림
    return () => { live = false; };
  }, [lookFonts]);
  useEffect(() => onBandImg(() => setLogoVer((v) => v + 1)), []); // 자막 배경 사진을 다 받으면 다시 그림
  const [bandVer, setBandVer] = useState(0);
  const dragDock = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const win = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    const row = (e.currentTarget as HTMLElement).parentElement;
    e.preventDefault();
    const sx = e.clientX, base = [...dockW];
    const tot = base.reduce((a, x) => a + x, 0);
    const pxFr = ((row?.getBoundingClientRect().width || 1000) - 3 * 4) / tot; // 1fr 이 몇 픽셀
    const pair = base[i - 1] + base[i], MIN = 0.4;
    let last = base;
    const mv = (ev: PointerEvent) => {
      const a = Math.min(pair - MIN, Math.max(MIN, base[i - 1] + (ev.clientX - sx) / pxFr));
      last = base.map((x, k) => (k === i - 1 ? a : k === i ? pair - a : x));
      setDockW(last);
    };
    const up = () => {
      win.removeEventListener("pointermove", mv);
      win.removeEventListener("pointerup", up);
      saveDockW(last);
    };
    win.addEventListener("pointermove", mv);
    win.addEventListener("pointerup", up);
  };
  const dockGrip = (i: number) => (
    <div onPointerDown={dragDock(i)} onDoubleClick={() => saveDockW(DOCK_W)} title="끌어서 칸 넓이 바꾸기 (두 번 누르면 처음대로)"
      onMouseEnter={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = C.accent; }}
      onMouseLeave={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = "transparent"; }}
      style={{ alignSelf: "stretch", cursor: "col-resize", display: "flex", justifyContent: "center", touchAction: "none" }}>
      <div style={{ width: 2, borderRadius: 1, background: "transparent" }} />
    </div>
  );
  const dragSplit = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window; // 녹화하기 창이 따로 떠 있어도
    const row = (e.currentTarget as HTMLElement).parentElement;
    e.preventDefault();
    const sx = e.clientX, base = leftW;
    // 왼쪽 미리보기는 적어도 480 남긴다
    const max = Math.min(700, (row?.getBoundingClientRect().width || 1000) - 16 - 480);
    let last = base;
    const mv = (ev: PointerEvent) => {
      last = Math.round(Math.min(Math.max(300, max), Math.max(300, base - (ev.clientX - sx))));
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
  const [cropHint, setCropHint] = useState<{ k: string; hx: number; hy: number } | null>(null); // Alt+끌기 자르는 중 — OBS처럼 초록 선 + 거리(px)
  /* 방송 그래픽 — 누르면 고르기(작은 막대) · 끌면 옮기기 · 두 번 누르면 글 고치기 */
  const [gSel, setGSel] = useState<GKey | null>(null);
  const [gCol, setGCol] = useState(false); // 고른 그래픽의 [색] 칸 펼침
  useEffect(() => setGCol(false), [gSel]);
  // 글 고치기 — 미리보기 아래 큰 칸 (쓰는 대로 바로 보이고, Esc 면 쓰기 전 글로). line: 헤드라인이면 처음 누른 줄
  const [gEdit, setGEdit] = useState<{ key: GKey; line: 1 | 2; orig: NewsGfx } | null>(null);
  const [logoVer, setLogoVer] = useState(0);
  const [capTick, setCapTick] = useState(0);
  const [cueOpen, setCueOpen] = useState(false);
  const gfxCvs = useRef<Partial<Record<GKey, HTMLCanvasElement | null>>>({}); // 그래픽마다 한 장 (앞뒤 순서대로 겹치게)
  const setGfx = (patch: Partial<NewsGfx>) => {
    const b0 = camBoxRef.current;
    setCamBox({ ...b0, gfx: { ...(b0.gfx || {}), ...patch } });
  };
  /** 헤드라인 고치기 — 처음엔 대본 #·## 줄이 보이니, 그 글을 칸에 채워 두고 고친다 */
  const editHead = (line: 1 | 2) => {
    const g0 = camBoxRef.current.gfx;
    const [d1, d2] = scriptHeads(pr.text);
    setGfx({ h1: g0?.h1 ?? d1, h2: g0?.h2 ?? d2 });
    void line;
    openTxt("head"); // 줄은 누른 자리로 이미 골라짐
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
    if (!stage.current || e.button !== 0 || lockRef.current.includes(key)) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.stopPropagation();
    setGSel(key);
    setNewsSel(null);
    selGfx(key);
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
  // 모니터만·카메라만도 창 하나 (2026-12-21 사장님: Ctrl+끌기 안쪽 옮기기 · Alt+끌기 자르기 · 채우기) — 그 영상은 늘 liveVid
  const newsAsp = (key: "scr" | "cam") => vidAsp(modeRef.current !== "both" || key === "scr" ? liveVid.current : camVid.current);
  /** 창 자리 — 뉴스 배치 두 창, 또는 모니터만·카메라만 창 하나(처음엔 화면 꽉 채움) */
  const itemsOf = (b: CamBox): { scr: NewsItem; cam: NewsItem } => {
    const as = newsAsp("scr"), ac = newsAsp("cam");
    if (modeRef.current === "both" || b.nw) return newsItems(b, as, ac);
    const full: Rect = [0, 0, 1920, 1080];
    return { scr: { ...coverItem(full, as), a: as }, cam: { ...coverItem(full, ac), a: ac } };
  };
  /** 배경 그림 비율 (이미지 레이어) */
  const bgAsp = (key: "bg" | "bg2") => {
    const b0 = camBoxRef.current;
    const im = (key === "bg" ? backdropOf(b0.bd, b0.bdColor) : backdropOf(b0.bd2, b0.bd2Color)) as (HTMLImageElement & HTMLCanvasElement) | null;
    const w = im?.naturalWidth || im?.width || 0, h = im?.naturalHeight || im?.height || 0;
    return w > 0 && h > 0 ? w / h : 16 / 9;
  };
  /** 배경 레이어 — 저장된 자리, 없으면 지금 틀에 꽉 채운 자리 */
  const bgItemOf = (key: "bg" | "bg2"): NewsItem => {
    const b0 = camBoxRef.current, st = key === "bg" ? b0.bgR : b0.bg2R;
    if (st) return st;
    const by = newsW ? newsBandTop(newsW.scr.win, newsW.cam.win) : 1080;
    const a = bgAsp(key);
    return { ...coverItem(key === "bg" ? bgRect(b0, by) : bg2Rect(b0, by), a), a };
  };
  /** 미리보기 배경 레이어 — 틀(R) 안에 그림 자리(full), 아래 배경은 위쪽 그러데이션 */
  const bgDiv = (key: "bg" | "bg2", R: Rect, it: NewsItem | undefined, url: string, fd: number) => {
    if (R[2] <= 0 || R[3] <= 0) return null;
    const Rf: Rect = fd > 0 ? [R[0], R[1] - fd / 2, R[2], R[3] + fd / 2] : R;
    const mk = fd > 0 ? `linear-gradient(to bottom, transparent 0, #000 ${((fd / Rf[3]) * 100).toFixed(2)}%)` : undefined;
    const F = it ? newsWin(it, it.a ?? 16 / 9).full : null;
    const pc = (v: number, d: number) => `${((v / d) * 100).toFixed(3)}%`;
    return (
      <div key={key} onPointerDown={(e) => { if (e.button === 0) dragNews(e, key, 0, 0); }} style={{ position: "absolute", zIndex: 0, ...rectPct(Rf), overflow: "hidden", maskImage: mk, WebkitMaskImage: mk, cursor: isLock(key) ? "default" : "move", touchAction: "none" }}>
        {F ? <div style={{ position: "absolute", left: pc(F[0] - Rf[0], Rf[2]), top: pc(F[1] - Rf[1], Rf[3]), width: pc(F[2], Rf[2]), height: pc(F[3], Rf[3]), background: `url(${url}) center / 100% 100%`, pointerEvents: "none" }} />
          : <div style={{ position: "absolute", inset: 0, background: `url(${url}) center / cover`, pointerEvents: "none" }} />}
      </div>
    );
  };
  const dragNews = (e: React.PointerEvent, key: string, hx: -1 | 0 | 1, hy: -1 | 0 | 1) => {
    if (!stage.current || lockRef.current.includes(key)) return;
    const window = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.preventDefault();
    e.stopPropagation();
    const isBg = key === "bg" || key === "bg2"; // 배경도 이미지 레이어처럼 — Ctrl 안쪽 옮기기 · Shift 한쪽 늘리기 · Alt 자르기 (2026-12-21 사장님)
    const mm = key.startsWith("m:") ? mOf(key) : undefined; // 사진·동영상 레이어도 같게
    if (key.startsWith("m:") && !mm) return;
    const wk = key as "scr" | "cam", bk = key as "bg" | "bg2";
    if (mm) { setNewsSel(null); setGSel(null); setSlotSel(null); setSrcCue(false); setSrcGfx(null); setSrcBg(false); setMSel(key); }
    else if (isBg) { setMSel(null); setNewsSel(null); setGSel(null); setSlotSel(null); setSrcCue(false); setSrcGfx(null); setSrcBg(true); setBgK(bk); }
    else { setMSel(null); setNewsSel(wk); setGSel(null); selSrc(wk); }
    const k = 1920 / stage.current.getBoundingClientRect().width;
    const a = mm ? mm.it.a ?? 16 / 9 : isBg ? bgAsp(bk) : newsAsp(wk);
    const its0 = itemsOf(camBoxRef.current);
    const it0 = mm ? mm.it : isBg ? bgItemOf(bk) : its0[wk];
    const w0 = newsWin(it0, a).win;
    // 붙는 자리 — 화면 가장자리·가운데, 다른 창 네 변, 격자 켜면 격자 선
    const { tx: gx, ty: gy } = snapTargets([key]);
    if (!isBg && !mm) {
      const ow = newsWin(its0[key === "scr" ? "cam" : "scr"], newsAsp(key === "scr" ? "cam" : "scr")).win; // 다른 창
      gx.push(ow[0], ow[0] + ow[2]);
      gy.push(ow[1], ow[1] + ow[3]);
    }
    if (camBoxRef.current.layout === "news") { gx.push(...GRID.x()); gy.push(...GRID.y()); } // 배치 선에는 늘 붙는다
    const SN = 14 * k; // 화면에서 14px 안이면 붙는다
    const near = (v: number, ts: number[]) => {
      let best: number | null = null;
      for (const t of ts) if (Math.abs(v - t) < SN && (best === null || Math.abs(v - t) < Math.abs(v - best))) best = t;
      return best;
    };
    const crop = Boolean(hx || hy) && (e.altKey || cropOnRef.current);
    if (crop) setCropHint({ k: key, hx, hy });
    const pan = !hx && !hy && (e.ctrlKey || e.metaKey); // Ctrl+끌기 — 창 틀은 그대로, 안의 화면만
    const x0 = e.clientX, y0 = e.clientY;
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) * k, dy = (ev.clientY - y0) * k;
      const free = ev.shiftKey; // Shift 누르면 붙지 않게
      let it: NewsItem;
      if (pan) {
        it = panInWin(it0, a, w0, dx, dy);
      } else if (!hx && !hy) {
        // 옮기기 — 창 왼쪽·오른쪽(위·아래) 변 중 가까운 쪽이 붙는다
        const off = (p: number, size: number, ts: number[], ln: number[]) => {
          if (free) return 0;
          let bd = Infinity, bt = 0;
          for (const v of [p, p + size / 2, p + size]) { const t = near(v, ts); if (t !== null && Math.abs(t - v) < Math.abs(bd)) { bd = t - v; bt = t; } }
          if (!isFinite(bd)) return 0;
          ln.push(bt);
          return bd;
        };
        const lx: number[] = [], lyy: number[] = [];
        it = { ...it0, x: it0.x + dx + off(w0[0] + dx, w0[2], gx, lx), y: it0.y + dy + off(w0[1] + dy, w0[3], gy, lyy) };
        setSnapLn({ gx: lx, gy: lyy });
      } else if (crop) {
        // 자르기 — 움직이는 변이 붙는 자리에 닿으면 붙는다
        const W = it0.h * a * (it0.sx ?? 1), H = it0.h;
        let [l, t, r, bm] = it0.c;
        const cl = (v: number, max: number) => Math.min(max, Math.max(0, v));
        const sn = (p: number, ts: number[]) => (free ? p : near(p, ts) ?? p);
        if (hx < 0) l = cl((sn(w0[0] + dx, gx) - it0.x) / W, 0.95 - r);
        if (hx > 0) r = cl((it0.x + W - sn(w0[0] + w0[2] + dx, gx)) / W, 0.95 - l);
        if (hy < 0) t = cl((sn(w0[1] + dy, gy) - it0.y) / H, 0.95 - bm);
        if (hy > 0) bm = cl((it0.y + H - sn(w0[1] + w0[3] + dy, gy)) / H, 0.95 - t);
        it = { ...it0, c: [l, t, r, bm] };
      } else if (ev.shiftKey) {
        // Shift+변 끌기 — 끄는 변만 움직인다 (다른 변은 그대로, 화면은 그 방향으로 늘어남 · OBS처럼 2026-12-21 사장님)
        const px = hx > 0 ? w0[0] : w0[0] + w0[2], py = hy > 0 ? w0[1] : w0[1] + w0[3];
        let nx = w0[2] + hx * dx, ny = w0[3] + hy * dy;
        if (hx) { const e2 = near(px + hx * nx, gx); if (e2 !== null) nx = Math.abs(e2 - px); }
        if (hy) { const e2 = near(py + hy * ny, gy); if (e2 !== null) ny = Math.abs(e2 - py); }
        const fx = hx ? Math.max(40, nx) / w0[2] : 1, fy = hy ? Math.max(30, ny) / w0[3] : 1;
        const sx = (it0.sx ?? 1) * fx / fy;
        it = { ...it0, h: it0.h * fy, x: hx ? px - (px - it0.x) * fx : it0.x, y: hy ? py - (py - it0.y) * fy : it0.y };
        if (Math.abs(sx - 1) > 0.001) it.sx = sx; else delete it.sx;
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
      if (mm) patchMedia(mm.id, { it: { ...it, a } });
      else if (isBg) setCamBox({ ...camBoxRef.current, [key === "bg" ? "bgR" : "bg2R"]: { ...it, a } });
      else setCamBox({ ...camBoxRef.current, nw: { ...its0, [key]: it } });
    };
    const up = () => {
      setCropHint(null);
      setSnapLn(null);
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };
  // 마우스 휠 = 기본·좌우 반반에서만 확대. 다른 곳에선 평소처럼 스크롤
  const newsSelRef = useRef(newsSel);
  newsSelRef.current = newsSel;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const key = newsSelRef.current;
      const b0 = camBoxRef.current;
      if (modeRef.current !== "both" && !key) return;
      // 기본·좌우 반반 — 휠로 카메라·화면 확대/축소 (마우스 자리를 기준으로, 2026-12-18 사장님)
      if (modeRef.current === "both" && b0.layout !== "news") {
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
      // 뉴스 배치·모니터만·카메라만 — 고른 창 위에서 Ctrl+휠 = 틀은 그대로, 안의 화면만 확대·축소 (마우스 자리를 기준으로, 2026-12-21 사장님)
      if (!key || lockRef.current.includes(key) || !(e.ctrlKey || e.metaKey)) return; // Ctrl+휠일 때만 (그냥 휠은 평소처럼 스크롤, 2026-12-21 사장님)
      const r = el.getBoundingClientRect();
      const k = 1920 / r.width;
      const px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
      const a = newsAsp(key);
      const its = itemsOf(b0);
      const it = its[key];
      const win = newsWin(it, a).win;
      if (px < win[0] || px > win[0] + win[2] || py < win[1] || py > win[1] + win[3]) return;
      e.preventDefault();
      // 줄이기는 틀 안에 다 들어간 크기의 30%까지, 키우기는 꽉 채운 크기의 8배까지
      const s0 = it.sx ?? 1, hIn = Math.min(win[3], win[2] / (a * s0)), hCover = Math.max(win[3], win[2] / (a * s0));
      const f0 = Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0015);
      const h = Math.min(hCover * 8, Math.max(hIn * 0.3, it.h * f0)), f = h / it.h;
      const n = { ...panInWin({ ...it, h, x: px - (px - it.x) * f, y: py - (py - it.y) * f }, a, win, 0, 0), a };
      setCamBox({ ...b0, nw: { ...its, [key]: n } });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  /** 고른 창 안의 화면을 처음처럼 — 가운데, 꽉 채움 */
  const fillNews = (key: "scr" | "cam") => {
    const b0 = camBoxRef.current;
    const its = itemsOf(b0);
    const win = newsWin(its[key], newsAsp(key)).win;
    setCamBox({ ...b0, nw: { ...its, [key]: { ...coverItem(win, newsAsp(key)), a: newsAsp(key), ...winSty(its[key]) } } });
    if (curScene.fit?.[key]) patchScene({ fit: { ...curScene.fit, [key]: undefined } }); // [꽉 채우기] = 잘라서 채우기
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
    selSrc("cam");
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
  /** 녹화에 넣는 PC 소리 크기 — 큐시트 동영상 소리가 나는 동안은 스피커에서 이미 막대만큼 줄었으니 다시 줄이지 않는다
   *  (들리는 크기 = 녹음 크기, 2026-12-23 사장님 "녹음할 때에도 PC 소리 음량만큼") */
  const cueSndRecRef = useRef(false);
  const pcRecGain = () => (pcMuted ? 0 : cueSndRecRef.current ? Math.max(1, pcVol) : pcVol);
  useEffect(() => {
    if (micGain.current) micGain.current.gain.value = micMuted ? 0 : micVol;
    if (pcGain.current) pcGain.current.gain.value = pcRecGain();
    setRecFileVolume(pcMuted ? 0 : pcVol); // 큐시트 동영상이 스피커로 나오는 크기
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [micMuted, micVol, pcMuted, pcVol]);
  const [phase, setPhase] = useState<"setup" | "count" | "rec" | "saving">("setup");
  // 스위처 (2026-12-24 사장님 "스위쳐같이") — 세팅 전환 방식 · 시간 · 밀어내기 방향, 세팅마다 작은 화면
  const [swTr, setSwTrState] = useState<SwTr>(() => {
    // 스위처 줄은 뺐다 (2026-12-24 사장님 "이 기능 별루다") — 세팅은 늘 바로 바뀐다 (컷)
    return { k: "cut", d: 0.5, dir: "l" };
  });
  const swTrRef = useRef(swTr);
  swTrRef.current = swTr;
  const setSwTr = (v: Partial<SwTr>) => { const n = { ...swTrRef.current, ...v }; setSwTrState(n); try { localStorage.setItem("gsv:swTr", JSON.stringify(n)); } catch {} };
  // 녹화 방식 (2026-12-24 사장님) — 레이어 녹화: 화면·카메라·자막을 따로 찍어 편집창에서 레이어로 / 일반 녹화: 미리보기 그대로 영상 한 개
  const [recKind, setRecKindS] = useState<"layer" | "plain">(() => { try { return localStorage.getItem("gsv:recKind") === "layer" ? "layer" : "plain"; } catch { return "plain"; } }); // 기본은 일반 녹화 (2026-12-24 사장님)
  const recKindRef = useRef(recKind);
  recKindRef.current = recKind;
  const setRecKind = (v: "layer" | "plain") => { setRecKindS(v); try { localStorage.setItem("gsv:recKind", v); } catch {} };
  const pvBox = useRef<HTMLDivElement>(null); // 미리보기 판 — 녹화 전 전환 미리 보기
  const thumbCvs = useRef<Record<string, HTMLCanvasElement | null>>({});
  // 미리보기 그래픽 겹침 — 녹화와 같은 함수로 (빈 글 자리엔 "두 번 눌러 쓰기")
  const vert916 = SHOW_916 && camBox.ar === "9:16";
  const swShow = false as boolean; // 스위처 줄 — 뺐다 (2026-12-24 사장님 "이 기능 별루다")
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
    if (!gfxShow) return;
    const cs = gfxCvs.current;
    for (const c of Object.values(cs)) c?.getContext("2d")!.clearRect(0, 0, 1920, 1080);
    const headCue = camBox.gfx?.headMode !== "text";
    // 큐시트 적용이면 녹화 전에도 대본의 첫 `# 제목`(누른 칸이 있으면 그 칸) — 손으로 적어 둔 제목 글이 이기지 않게 (2026-12-21 사장님 "제목 자막 적용 안 됨")
    const heads = prOpen && headCue ? cueHeadAt(pr.text, posNow().line) ?? undefined : headCue ? cueHeadAt(pr.text, cuePick.head ?? 0) ?? undefined : undefined;
    const pickCap = !prOpen && cuePick.sub !== undefined ? scriptCapAt(pr.text, cuePick.sub, 0) : undefined; // 큐시트 칸을 누른 자막
    const its = newsG
      ? gfxItems(camBox.gfx, pr.text, true, camBox.gfx?.subMode === "script" ? (prOpen ? capNow() : pickCap) : undefined, heads) // 녹화 전엔 첫 문장(또는 누른 칸), 미리 읽어 보기 중엔 흐르게
      : gfxItems(lite(camBox.gfx, pr.text), pr.text, true, prOpen ? capNow() : pickCap, heads); // 뉴스 배치가 아니면 로고·윗 자막·아래 자막
    for (const it of its) { const c = cs[it.key]; if (c) it.draw(c.getContext("2d")!); }
    if (!newsG) return;
    if (hasNewsLogo() && !gfxItems(camBox.gfx, pr.text, false).some((i) => i.key === "logo") && gOn(camBox.gfx, "logo")) {
      const t = setTimeout(() => setLogoVer((v) => v + 1), 300); // 로고 그림 불러오는 중
      return () => clearTimeout(t);
    }
  }, [camBox, pr.text, logoVer, gfxShow, capTick, prOpen, newsG, cuePick]);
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
  // 레이어별 녹화 (2026-12-24 사장님: "레이어별로 따로 녹화해서 편집창에서") — 바탕·얼굴 따로 찍고, 얼굴 자리·메인텍스트 글은 기록
  const sepRef = useRef<{ base: MediaStream; cam: MediaStream | null; scr: MediaStream | null; cue: MediaStream | null; sgeo: RecGeo[]; qgeo: RecGeo[]; geo: RecGeo[]; caps: RecCap[]; name: boolean; t0: number; camTop?: boolean; gfx: RecGfx[]; gl: Record<string, string>; zl: { t: number; z: string[] }[]; gs: { t: number; g: Record<string, unknown> }[]; gsl: string; sw: SwLog[] } | null>(null);
  /** 따로 찍는 파일들 — 얼굴 · 모니터 · 큐시트 자료 (소리 없이) */
  const sideRec = useRef<{ k: "cam" | "scr" | "cue"; r: MediaRecorder; token: string; writes: Promise<void> }[]>([]);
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
  //  세팅에 쓰는 카메라·사진 카메라는 모두 미리 켜 둔다 — 세팅을 바꿀 때 다시 열면 0.5~2초 멈췄다 (2026-12-24 사장님 "방송국처럼 스무스하게")
  const camPool = useRef(new Map<string, Promise<MediaStream>>());
  const camKey = useRef<Record<string, string>>({}); // 고른 카메라 → 실제로 연 카메라 ("" 기본 → 진짜 카메라 id)
  const releaseCam = (keep?: string[]) => {
    for (const [id, p] of [...camPool.current]) {
      if (keep?.includes(id)) continue;
      camPool.current.delete(id);
      p.then((st) => st.getTracks().forEach((t) => t.stop())).catch(() => {});
    }
  };
  const camAlive = (st: MediaStream) => st.getVideoTracks().some((t) => t.readyState === "live");
  /** 화면에 나오는 카메라만 돌린다 — 나머지(미리 켜 둔 것)는 쉬게 (보정·배경 지우기를 하나만) */
  const camRef = useRef(cam);
  camRef.current = cam;
  const camOnly = () => {
    const act = modeRef.current !== "screen" ? camKey.current[camRef.current] ?? camRef.current : null;
    for (const [id, p] of camPool.current) p.then((st) => { const on = id === act; for (const t of st.getVideoTracks()) if (t.enabled !== on) t.enabled = on; }).catch(() => {});
  };
  const camOn = (st: MediaStream) => { for (const t of st.getVideoTracks()) t.enabled = true; camOnly(); };
  const openCam = async (id: string): Promise<MediaStream> => {
    // "기본 카메라"(빈칸) — 윈도우 기본은 OBS 가상 카메라(모니터가 나옴)·얼굴 인식 카메라일 수 있다. 진짜 카메라를 골라 연다 (2026-12-21 사장님 "카메라인데 왜 모니터가 나와")
    if (!id) {
      const d = await navigator.mediaDevices.enumerateDevices().catch(() => [] as MediaDeviceInfo[]);
      const named = d.filter((x) => x.kind === "videoinput" && x.label);
      const real = named.filter((x) => camScore(x) === 0);
      if (real[0]) id = real[0].deviceId;
      else if (named.length) throw new Error("진짜 카메라를 찾지 못했어요 (가상 카메라만 있어요)");
    }
    const want0 = id;
    const c = camPool.current.get(id);
    if (c) {
      const st = await c.catch(() => null);
      if (st && camAlive(st)) { camKey.current[want0] = id; return st; }
      if (camPool.current.get(id) === c) camPool.current.delete(id);
    }
    camKey.current[want0] = id;
    // 카메라 보정(필터·피부·배경)을 거친 영상 — 미리보기·화면+카메라 원·녹화가 모두 이것을 쓴다 (보이는 그대로 녹화)
    const p = isCamPhoto(id)
      ? camPhotoStream(id).then(fxStream) // 카메라 대신 사진도 보정·반전을 거친다 (2026-12-21 사장님)
      : navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, width: 1280, height: 720 } : { width: 1280, height: 720 }, audio: false }).then(fxStream);
    camPool.current.set(id, p);
    p.catch(() => {
      if (camPool.current.get(id) === p) camPool.current.delete(id);
    });
    return p;
  };
  const liveFromCam = useRef<MediaStream | null>(null);
  const [camPicked, setCamPicked] = useState(false); // 쓸 카메라를 정한 뒤에 연다 (정하기 전에 열면 고른 뒤 또 열어야 한다)
  const liveTarget = mode === "camera" ? (camPicked ? `cam:${cam}` : "") : hover || source;
  const [liveRetry, setLiveRetry] = useState(0); // 카메라가 안 열리면 3초마다 다시 (다른 프로그램이 놓으면 저절로 돌아오게)
  useEffect(() => {
    if (phase !== "setup" || !liveTarget) return;
    let dead = false;
    const t = setTimeout(async () => {
      try {
        let st: MediaStream;
        if (mode === "camera") {
          st = await openCam(cam);
          if (dead) return;
          camOn(st);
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
        if (!dead && mode === "camera") {
          // 카메라가 안 열려도 미리보기 판은 그대로 — 검은 화면 위에 로고·자막·그래픽은 보이게 (2026-12-21 사장님 "카메라가 꺼지면 전체가 셧다운")
          setCamErr(errOf(e));
          stopLive();
          if (liveVid.current) liveVid.current.srcObject = null;
          setLive(true);
          setTimeout(() => !dead && setLiveRetry((n) => n + 1), 3000);
          return;
        }
        setLive(false);
      }
    }, hover ? 180 : 0); // 마우스를 지나가기만 할 때 여러 번 켜지지 않게
    return () => {
      dead = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveTarget, phase, mode, liveRetry]);
  useEffect(() => () => stopLive(), []);
  // 화면 + 카메라 — 녹화 전에도 모니터 위에 카메라 원을 겹쳐 보여 준다 (녹화 결과와 같은 자리·크기)
  const [camLive, setCamLive] = useState(false);
  const camSt = useRef<MediaStream | null>(null);
  const camVid = useRef<HTMLVideoElement>(null);
  // 흐린 배경으로 채우기 — 같은 영상을 한 장 더 흐리게 깔아 둔다 (미리보기)
  const scrBlurV = useRef<HTMLVideoElement>(null);
  const camBlurV = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    for (const [b2, src] of [[scrBlurV.current, liveVid.current], [camBlurV.current, camVid.current]] as const) {
      if (b2 && src && b2.srcObject !== src.srcObject) { b2.srcObject = src.srcObject; b2.play().catch(() => {}); }
    }
  });
  const stopCamLive = () => {
    camSt.current = null; // 같이 쓰는 카메라라 끄지 않는다
    setCamLive(false);
  };
  // 카메라가 다른 곳에서 꺼지면(카메라 바꾸기·장치 다시 찾기·사진 카메라 등) 다시 연다 — 미리보기 카메라가 비던 문제 (2026-12-21 사장님)
  const [camRetry, setCamRetry] = useState(0);
  useEffect(() => {
    if (phase !== "setup" || mode !== "both") return;
    const t = setInterval(() => {
      const st = camSt.current;
      if (st && !camAlive(st)) { camSt.current = null; setCamRetry((n) => n + 1); return; }
      const v = camVid.current; // 미리보기 칸이 새로 그려져 영상이 빠졌으면 다시 넣는다
      if (st && v && v.srcObject !== st) { v.srcObject = st; v.play().catch(() => {}); }
    }, 700);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode]);
  useEffect(() => {
    if (phase !== "setup" || mode !== "both") return stopCamLive();
    if (!camPicked) return;
    let dead = false;
    openCam(cam).then((st) => {
      if (dead) return;
      camOn(st);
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
  }, [phase, mode, cam, camPicked, camRetry]);
  useEffect(() => () => stopCamLive(), []);
  // 화면만 녹화할 땐 카메라를 꺼 둔다 (카메라 불이 켜져 있지 않게) · 창을 닫으면 끈다
  //  미리 켜 두기 — 세팅들이 쓰는 카메라를 모두 (카메라를 쓰는 세팅이 하나도 없을 때만 끈다)
  const warmCams = [...new Set(scn.list.filter((s) => s.mode !== "screen").map((s) => s.cam || ""))];
  const warmKey = JSON.stringify(warmCams);
  useEffect(() => {
    if (!camPicked || (phase !== "setup" && phase !== "count" && phase !== "rec")) return;
    if (!warmCams.length) { if (mode === "screen") releaseCam(); return; }
    let dead = false;
    void (async () => {
      for (const id of warmCams) {
        if (dead) return;
        try { await openCam(id); } catch { /* 못 여는 것은 그 세팅에서 다시 */ }
      }
      if (!dead) camOnly();
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warmKey, camPicked, phase, mode]);
  useEffect(() => () => releaseCam(), []);
  useEffect(() => { camOnly(); }, [cam, mode]); // eslint-disable-line react-hooks/exhaustive-deps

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
            if (want && want === now && camPool.current.has("")) { camPool.current.set(want, camPool.current.get("")!); camPool.current.delete(""); }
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
      // 실제 카메라만 — OBS 같은 가상 카메라·얼굴 인식용(적외선) 카메라는 목록에서 뺀다 (2026-12-21 사장님)
      const vids = d.filter((x) => x.kind === "videoinput" && camScore(x) === 0);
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
      const sc = scnRef.current.list.find((x) => x.id === scnRef.current.cur);
      if (sc?.src && s.some((x) => x.id === sc.src)) setSource(sc.src); // 장면이 기억한 모니터
      else if (s[0]) setSource(s[0].id);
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
    scrPool.current.clear();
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
  const comp = useRef<{ sv: HTMLVideoElement; cv: HTMLVideoElement; screen: MediaStream | null; screenSrc: string; camera: MediaStream | null; camId?: string; busy: Promise<void> } | null>(null);
  // 녹화 중 모니터도 미리 켜 둔다 — 모니터를 바꾸는 세팅으로 갈 때 다시 열지 않게 (2026-12-24 사장님 "스무스하게"). 사진·동영상 파일은 그때그때
  const scrPool = useRef(new Map<string, MediaStream>());
  const attachScreen = async (src: string) => {
    const c = comp.current;
    if (!c) return;
    const kept = !isFileSrc(src) ? scrPool.current.get(src) : undefined;
    const st = kept && kept.getVideoTracks().some((t) => t.readyState === "live") ? kept : await screenStream(src, 30, true);
    if (comp.current !== c) { if (st !== kept) st.getTracks().forEach((t) => t.stop()); return; }
    const old = c.screen, oldSrc = c.screenSrc;
    c.screen = st;
    c.screenSrc = src;
    if (st !== kept) streams.current.push(st);
    if (!isFileSrc(src)) scrPool.current.set(src, st);
    c.sv.srcObject = st;
    await c.sv.play().catch(() => {});
    if (old && old !== st && (isFileSrc(oldSrc) || scrPool.current.get(oldSrc) !== old)) old.getTracks().forEach((t) => t.stop()); // 모니터는 켜 둔 채로
    if (kept && st === kept) void b.record.choose(monOf(src)).catch(() => {});
  };
  /** 녹화 시작 때 — 세팅들이 쓰는 다른 모니터도 열어 둔다 (작은 막대·프롬프터는 원래 모니터에 되돌림) */
  const warmScreens = async () => {
    const c = comp.current;
    if (!c) return;
    const want = [...new Set(scn.list.filter((s) => s.mode !== "camera" && s.src && !isFileSrc(s.src) && sources.some((x) => x.id === s.src)).map((s) => s.src!))];
    for (const id of want) {
      if (comp.current !== c) return;
      if (scrPool.current.get(id)?.getVideoTracks().some((t) => t.readyState === "live")) continue;
      try {
        const st = await screenStream(id, 30, false);
        if (comp.current !== c) { st.getTracks().forEach((t) => t.stop()); return; }
        scrPool.current.set(id, st);
        streams.current.push(st);
      } catch { /* 못 열면 그 세팅으로 갈 때 다시 */ }
    }
    await b.record.choose(monOf(source)).catch(() => {});
  };
  const attachCam = async () => {
    const c = comp.current;
    // 녹화 중에 카메라·사진을 바꾸면 그것으로 갈아 끼운다 (2026-12-21 사장님 "녹화 중에 카메라 선택")
    if (!c || (c.camera && c.camId === cam)) return;
    // 미리 켜 둔 카메라로 갈아 끼우기만 — 앞 카메라도 끄지 않는다 (다시 열지 않게, 창을 닫을 때 끈다)
    const st = await openCam(cam);
    if (comp.current !== c) return;
    c.camera = st;
    c.camId = cam;
    camOn(st);
    c.cv.srcObject = st;
    await c.cv.play().catch(() => {});
  };
  const detachCam = () => {
    const c = comp.current;
    if (!c?.camera) return;
    c.camera = null; // 끄지 않고 빼기만 (미리 켜 둔 카메라)
    c.camId = undefined;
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
  }, [mode, source, phase, cam]);
  // 큐시트 자료 줄기 — 녹화 전엔 미리보기 칸에, 녹화 중엔 녹화 캔버스가 가져다 그린다 (2026-12-20 사장님)
  const cueVid = useRef<HTMLVideoElement>(null);
  cueFxRef.current = curScene.cueFx;
  const cueOnNow = !(curScene.cueOff ?? true) && !curScene.cueHide && !vert916 && !curScene.cueTo && !scrHold; // 녹화할 화면을 고른 동안은 그 화면
  const cueTo: "scr" | "cam" | undefined = (!vert916 && curScene.cueTo === "scr" && !(scrHold && curScene.cueTo === "scr") && (curScene.cueTo === "scr" ? mode !== "camera" : mode !== "screen") ? (curScene.cueTo as "scr" | "cam") : undefined) as "scr" | "cam" | undefined;
  const manCue = phase !== "setup" && !prOpen; // 프롬프터 없이 녹화 중 — 큐시트는 손으로
  const cueShowN = phase === "setup" && !prOpen ? cuePrev : manCue ? cueMan : cueN;
  // 녹화를 시작하면 미리보기로 골라 둔 clip 부터 (프롬프터 없이 녹화할 때)
  useEffect(() => {
    if (phase === "count") cueManGo(prOpen ? -1 : cuePrev, true);
    if (phase === "setup") setCueMan(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  /** 작은 녹화 창의 [◀ 이전 clip] [다음 clip ▶] — 자료를 넣은 clip 만 차례로 */
  const manNums = () => [...new Set(recFiles.map((f) => f.slot ?? 0).filter((n) => n > 0))].sort((a, b) => a - b);
  const manStep = (d: 1 | -1) => {
    const ns = manNums();
    const nx = d > 0 ? ns.find((n) => n > cueMan) : [...ns].reverse().find((n) => cueMan < 0 || n < cueMan);
    cueManGo(nx ?? -1, true);
  };
  // 화면 3 — 큐시트 자료(번호마다 바뀜) 또는 고정(카메라·모니터·사진 한 장)
  const xSrc = curScene.cueSrc && (!isFileSrc(curScene.cueSrc) || recFiles.some((f) => f.id === curScene.cueSrc)) ? curScene.cueSrc : "";
  const cueId = scrHold && cueTo !== "cam" ? "" : !(cueOnNow || cueTo) ? "" : xSrc && !cueTo ? (xSrc === "cam" ? `cam:${cam}` : xSrc) : cueShowN > 0 ? recFiles.find((f) => f.slot === cueShowN)?.id || "" : "";
  const cueCur = useRef<{ key: string; st: MediaStream | null; shared: boolean }>({ key: "", st: null, shared: false });
  // 지금 나오는 큐시트 자료의 출처 자막 (2026-12-21 사장님 "출처를 보여주고")
  const cueCredit = (cueId && recFiles.find((f) => f.id === cueId)?.credit) || "";
  const cueCreditRef = useRef("");
  cueCreditRef.current = cueCredit;
  // 이 번호의 영상 소리 — 동영상 clip 은 늘 소리를 낸다 (미리보기부터, PC 소리 막대로 크기 조절) (2026-12-21 · 12-23 사장님)
  const cueSnd = isFileSrc(cueId) && recFiles.some((f) => f.id === cueId && f.kind === "video");
  const cueSndRec = phase !== "setup" && cueSnd;
  cueSndRecRef.current = cueSndRec;
  useEffect(() => {
    if (pcGain.current) pcGain.current.gain.value = pcRecGain();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueSndRec]);
  const cueKey = `${phase === "setup" ? "set" : "rec"}:${cueId}:${cueSnd ? 1 : 0}`;
  // 세팅을 바꿔 잠깐 안 보였던 B롤은 끄지 않고 세워 둔다 — 돌아오면 이어서 (처음부터 다시 움직이지 않게, 2026-12-24 사장님). 소리 있는 영상은 소리가 남아 예전처럼 끈다
  const cuePark = useRef(new Map<string, MediaStream>());
  useEffect(() => {
    let dead = false;
    const recP = phase !== "setup";
    (async () => {
      if (cueCur.current.key === cueKey) return;
      let st: MediaStream | null = null, shared = false;
      const parked = cuePark.current.get(cueKey);
      if (parked && parked.getVideoTracks().some((t) => t.readyState === "live")) { st = parked; cuePark.current.delete(cueKey); }
      else try {
        if (cueId.startsWith("cam:")) { st = (recP && comp.current?.camera) || (await openCam(cueId.slice(4))); shared = true; }
        else if (cueId) {
          st = await screenStream(cueId, 30, cueSnd);
          if (!isFileSrc(cueId)) void b.record.choose(monOf(source)).catch(() => {}); // 작은 막대·프롬프터는 원래 모니터에
        }
      } catch { st = null; }
      if (dead) { if (st && !shared) st.getTracks().forEach((t) => t.stop()); return; }
      const old = cueCur.current;
      if (old.st && !old.shared && old.st !== st) {
        if (!old.key.endsWith(":1") && isFileSrc(old.key.split(":").slice(1, -1).join(":"))) {
          cuePark.current.set(old.key, old.st);
          while (cuePark.current.size > 4) { const [k0, s0] = cuePark.current.entries().next().value!; s0.getTracks().forEach((t) => t.stop()); cuePark.current.delete(k0); }
        } else old.st.getTracks().forEach((t) => t.stop());
      }
      cueCur.current = { key: cueKey, st, shared };
      const v = cueVid.current;
      if (v && !recP) { v.srcObject = st; if (st) v.play().catch(() => {}); }
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueKey]);
  useEffect(() => () => { const c = cueCur.current; if (c.st && !c.shared) c.st.getTracks().forEach((t) => t.stop()); for (const s0 of cuePark.current.values()) s0.getTracks().forEach((t) => t.stop()); cuePark.current.clear(); }, []);
  const cueRect = (): Rect => regionsNow(true).find((r) => r.k === "cue")?.rect || curScene.cueR || [0, 0, 1920, 1080];
  const cueDrawRef = useRef<{ on: boolean; rect: Rect; to?: "scr" | "cam"; tr?: Rect; rr?: number }>({ on: false, rect: [0, 0, 1920, 1080] });
  const zRef = useRef<string[]>(["scr", "cam", "cue", "sub", "name", "txt", "head", "logo"]); // 녹화 층 (아래 → 위)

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
    const qv = document.createElement("video"); // 큐시트 자료
    qv.muted = true;
    qv.playsInline = true;
    const c = { sv, cv, screen: null, screenSrc: "", camera: null, busy: Promise.resolve() };
    comp.current = c;
    if (mode !== "camera") await attachScreen(source);
    else await b.record.choose(monOf(source)); // 작은 막대·프롬프터는 고른 모니터에
    if (mode !== "screen") await attachCam();
    c.busy = c.busy.then(() => warmScreens()); // 다른 세팅 모니터는 뒤에서 (녹화 시작을 늦추지 않게)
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
        g.gain.value = pcRecGain();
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
    const G = canvas.getContext("2d")!;
    let g = G;
    // 스위처 전환 — 세팅이 바뀌면 바로 앞 그림을 잡아 두고, 새 그림 위에 디졸브·밀어내기·와이프로 겹친다 (미리보기, 2026-12-24 사장님)
    //  레이어별 녹화 파일에는 그대로 찍히고, 바뀐 때·방식은 적어 두어 편집기 클립 전환으로 넣는다
    const swPrev = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
    const swNew = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
    const sw = { scene: scnRef.current.cur, on: false, t0: 0, k: "cut" as SwK, d: 0.5, dir: "l" as SwTr["dir"] };
    let thumbAt = 0;
    const swBegin = () => {
      const cur = scnRef.current.cur;
      if (cur === sw.scene) return;
      sw.scene = cur;
      const tr = swTrRef.current;
      const S0 = sepRef.current;
      if (S0 && S0.t0) S0.sw.push({ t: +((performance.now() - S0.t0) / 1000).toFixed(3), k: tr.k, d: tr.d, ...(tr.k === "push" ? { dir: tr.dir } : {}) });
      if (tr.k === "cut") { sw.on = false; return; }
      const pc = swPrev.getContext("2d")!;
      pc.clearRect(0, 0, swPrev.width, swPrev.height);
      pc.drawImage(canvas, 0, 0);
      Object.assign(sw, { on: true, t0: performance.now(), k: tr.k, d: tr.d, dir: tr.dir });
    };
    const swEnd = () => {
      const now = performance.now();
      // 지금 세팅 작은 화면 — 1초에 4번
      if (now - thumbAt > 250) { thumbAt = now; const tc = thumbCvs.current[scnRef.current.cur]; tc?.getContext("2d")?.drawImage(canvas, 0, 0, tc.width, tc.height); }
      if (!sw.on) return;
      const lin = Math.min(1, (now - sw.t0) / (sw.d * 1000));
      if (lin >= 1) { sw.on = false; return; }
      const a = lin < 0.5 ? 2 * lin * lin : 1 - Math.pow(-2 * lin + 2, 2) / 2; // 처음·끝 천천히
      const W = canvas.width, H = canvas.height;
      G.save();
      if (sw.k === "dissolve") { G.globalAlpha = 1 - a; G.drawImage(swPrev, 0, 0); }
      else if (sw.k === "wipe") { G.beginPath(); G.rect(a * W, 0, W - a * W, H); G.clip(); G.drawImage(swPrev, 0, 0); }
      else if (sw.k === "push") {
        const nc = swNew.getContext("2d")!;
        nc.clearRect(0, 0, W, H);
        nc.drawImage(canvas, 0, 0);
        const [ux, uy] = sw.dir === "r" ? [1, 0] : sw.dir === "u" ? [0, -1] : sw.dir === "d" ? [0, 1] : [-1, 0]; // 화면이 움직이는 쪽
        G.fillStyle = "#000";
        G.fillRect(0, 0, W, H);
        G.drawImage(swPrev, ux * a * W, uy * a * H);
        G.drawImage(swNew, ux * (a - 1) * W, uy * (a - 1) * H);
      }
      G.restore();
    };
    // 레이어별 녹화 — 바탕(얼굴·메인텍스트·이름표를 뺀 화면)은 baseCv 에 그려 녹화하고, 미리보기(G)는 바탕 + 얼굴 + 자막을 얹는다.
    //  얼굴은 camRecCv 에 그대로 한 장 (카메라를 바꿔도 끊기지 않게), 자리·자막 글은 그릴 때마다 보고 바뀌면 적는다
    const sepOn = !vert && recKindRef.current === "layer"; // 일반 녹화는 미리보기 그대로 한 장
    const baseCv = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 });
    const BG = baseCv.getContext("2d")!;
    const camRecCv = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
    const CG = camRecCv.getContext("2d")!;
    // 창 레이어 — 얼굴(cam)·모니터(scr): 그린 자리를 보고 편집기 레이어 자리로 (3단계, 2026-12-24 "소스 레이어별로")
    type WinK = "cam" | "scr";
    const wins: Record<WinK, { win?: Rect; r?: number; circle?: boolean; lw?: number; lc?: string; flip?: boolean }> = { cam: {}, scr: {} };
    const hits: Record<WinK, { dest: Rect; clip: Rect; sw: number; sh: number } | null> = { cam: null, scr: null };
    const scrRecCv = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 });
    const SG = scrRecCv.getContext("2d")!;
    const cueRecCv = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 });
    const QG = cueRecCv.getContext("2d")!;
    let cueHit: { rect: Rect; rr: number } | null = null; // 큐시트 자료가 그려진 창
    let lastSGeo = "", lastQGeo = "";
    let curCap = "", curName = false, lastGeo = "", lastCap = "", gDirty = true;
    let curHead: HeadInfo | null = null; // 지금 제목 자막 글·자리 (편집기 텍스트 레이어로)
    const GFX_KEYS = ["head", "logo", "txt"]; // 제목 자막 · 로고 · 글 — 바탕에서 빼고 그림으로 남긴다 (2단계, 2026-12-24 사장님 "위에 2개는 따로 안나오나")
    const sepKey = (k: string) => k === "cam" || k === "sub" || k === "name" || GFX_KEYS.includes(k);
    /** sw·sh = 그린 카메라 그림 원래 크기 (얼굴 파일은 이것을 16:9 로 가운데 잘라 저장 — camGeo 가 맞춘다) */
    const markCam = (dest: Rect, clip: Rect, sw = cv.videoWidth || 1280, sh = cv.videoHeight || 720) => { if (g === G) hits.cam = { dest, clip, sw, sh }; };
    const markScr = (dest: Rect, clip: Rect, sw = sv.videoWidth || 1920, sh = sv.videoHeight || 1080) => { if (g === G) hits.scr = { dest, clip, sw, sh }; };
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
        const k0 = Math.max(W / 1280, H / 720);
        markCam([X + (W - 1280 * k0) / 2, Y + (H - 720 * k0) / 2, 1280 * k0, 720 * k0], [X, Y, W, H], 1280, 720);
        return;
      }
      const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
      const k = cover ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh);
      if (v === cv || v === sv) {
        // 얼굴·모니터 자리 — 확대(z)까지 넣은 영상 네모 · 보이는 칸
        const D: Rect = [X + (W - vw * k) / 2, Y + (H - vh * k) / 2, vw * k, vh * k];
        const px = X + W * ox, py = Y + H * oy, zz = z > 1 ? z : 1;
        (v === cv ? markCam : markScr)([px + (D[0] - px) * zz, py + (D[1] - py) * zz, D[2] * zz, D[3] * zz], [X, Y, W, H], vw, vh);
      }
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
    // 큐시트 자료 — 화면·카메라 위, 자막·로고 아래
    // 큐시트 사진 그리기 — 번호가 바뀌면 [서서히]면 0.5초 겹쳐 바뀜, [바로]면 툭 (2026-12-21 사장님)
    const cuePrevCv = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 });
    const cs = { st: null as MediaStream | null, t0: 0, prev: false, wait: false, kind: "fade" as Trans };
    const fitTo = (cx: CanvasRenderingContext2D, v: HTMLVideoElement, X: number, Y: number, W: number, H: number, cover: boolean) => {
      const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
      const k = cover ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh);
      cx.drawImage(v, X + (W - vw * k) / 2, Y + (H - vh * k) / 2, vw * k, vh * k);
    };
    const cuePaint = (X: number, Y: number, W: number, H: number, rr: number, cover: boolean) => {
      const st = cueCur.current.st;
      if (st !== cs.st) {
        // 전환 종류 — 전환 끄기면 모두 바로, 켜면 clip 마다 큐시트대로 (2026-12-21 사장님 "조금 다양하게")
        cs.kind = cueFxRef.current?.tr === "cut" ? "cut" : cueTrRef.current || "fade";
        // 바뀌기 직전 그림을 잡아 둔다
        cs.prev = false;
        if (cs.kind !== "cut" && cs.st && qv.readyState >= 2) {
          const pc = cuePrevCv.getContext("2d")!;
          pc.clearRect(0, 0, 1920, 1080);
          if (!cover) { pc.fillStyle = "#000"; pc.fillRect(X, Y, W, H); }
          pc.save(); pc.beginPath(); pc.rect(X, Y, W, H); pc.clip(); fitTo(pc, qv, X, Y, W, H, cover); pc.restore();
          cs.prev = true;
        }
        cs.st = st;
        cs.t0 = performance.now();
        cs.wait = Boolean(st);
        qv.srcObject = st;
        if (st) qv.play().catch(() => {});
      }
      const ready = Boolean(st) && qv.readyState >= 2;
      if (cs.wait && ready) { cs.wait = false; cs.t0 = performance.now(); } // 새 그림이 뜬 때부터 셈
      const k = cs.kind, dur = k === "push" || k === "pushUp" || k === "wipe" ? 600 : 500;
      const lin = k === "cut" ? 1 : Math.min(1, (performance.now() - cs.t0) / dur);
      const a = lin < 0.5 ? 2 * lin * lin : 1 - Math.pow(-2 * lin + 2, 2) / 2; // 부드럽게 (처음·끝 천천히)
      const moving = cs.prev && lin < 1;
      if (!ready && !moving) return;
      if (g === QG) cueHit = { rect: [X, Y, W, H], rr }; // 레이어별 녹화 — 자료 창 자리
      g.save();
      g.beginPath();
      g.roundRect(X, Y, W, H, Math.max(0, Math.min(rr, Math.min(W, H) / 2)));
      g.clip();
      const prevAt = (dx: number, dy: number, alpha = 1) => { g.save(); g.globalAlpha = alpha; g.drawImage(cuePrevCv, X, Y, W, H, X + dx, Y + dy, W, H); g.restore(); };
      const newAt = (dx: number, dy: number, alpha = 1, sc = 1) => {
        g.save();
        g.globalAlpha = alpha;
        if (sc !== 1) { g.translate(X + W / 2, Y + H / 2); g.scale(sc, sc); g.translate(-(X + W / 2), -(Y + H / 2)); }
        if (!cover) { g.fillStyle = "#000"; g.fillRect(X + dx, Y + dy, W, H); }
        fitTo(g, qv, X + dx, Y + dy, W, H, cover);
        g.restore();
      };
      if (cs.wait) { if (cs.prev) prevAt(0, 0); } // 새 그림을 받는 동안은 앞 그림 그대로
      else if (!moving) { if (ready) newAt(0, 0); }
      else if (k === "push") { prevAt(-a * W, 0); if (ready) newAt((1 - a) * W, 0); }
      else if (k === "pushUp") { prevAt(0, -a * H); if (ready) newAt(0, (1 - a) * H); }
      else if (k === "wipe") {
        if (ready) { prevAt(0, 0); g.save(); g.beginPath(); g.rect(X, Y, W * a, H); g.clip(); newAt(0, 0); g.restore(); }
        else { g.save(); g.beginPath(); g.rect(X + W * a, Y, W * (1 - a), H); g.clip(); prevAt(0, 0); g.restore(); } // 사진이 닦여 나가고 원래 화면
      }
      else if (k === "zoom") { prevAt(0, 0, ready ? 1 : 1 - a); if (ready) newAt(0, 0, a, 1.15 - 0.15 * a); }
      else { prevAt(0, 0, ready ? 1 : 1 - a); if (ready) newAt(0, 0, a); } // 서서히
      g.restore();
      // 출처 자막 — 자료 창 오른쪽 위(로고 아래)에 작게
      const crd = cueCreditRef.current;
      if (crd && ready && !moving) {
        g.save();
        const fs = Math.max(14, Math.round(H * 0.026));
        g.font = `600 ${fs}px Pretendard, "Malgun Gothic", sans-serif`;
        const tw = Math.min(g.measureText(crd).width, W * 0.6);
        const px = fs * 0.5, bx = X + W - tw - px * 2 - fs * 0.6, by = Y + H * 0.16;
        g.fillStyle = "rgba(0,0,0,.55)";
        g.fillRect(bx, by, tw + px * 2, fs * 1.6);
        g.fillStyle = "rgba(255,255,255,.92)";
        g.textBaseline = "middle";
        g.fillText(crd, bx + px, by + fs * 0.8, tw);
        g.restore();
      }
    };
    const cueLayer = () => {
      const d = cueDrawRef.current;
      if (!d.on) return;
      cuePaint(...d.rect, 0, false);
    };
    // 큐시트 적용한 모니터·카메라 창 — 번호에 사진이 있으면 그 창 자리에 (없으면 원래 화면 그대로, 2026-12-21 사장님)
    const cueInto = () => {
      const d = cueDrawRef.current;
      if (!d.to || !d.tr) return;
      cuePaint(...d.tr, d.rr || 0, true);
    };
    // 층 — [소스 선택] 목록 아래에서 위로 (2026-12-20 사장님 "소스 위치에 따라 레이어 위치")
    // 가볍게 (2026-12-21 사장님) — 자막·제목·이름표·로고는 글·모양이 바뀔 때만 한 번 그려 두고, 매 장면엔 그려 둔 그림을 붙이기만.
    // 그림·글꼴이 늦게 들어오는 것은 1초마다 한 번 새로 그려서 맞춘다
    const gCache: { sig: string; t: string; at: number; layers: { key: string; c: HTMLCanvasElement; r: Rect }[] } = { sig: "", t: "", at: 0, layers: [] };
    const gPool: Record<string, HTMLCanvasElement> = {};
    const gfxPaint = (gx: NewsGfx | undefined, cap?: string) => {
      const t = prTextRef.current;
      // 레이어별 녹화 — 지금 메인텍스트에 나오는 글 (gfxItems 와 같은 규칙) · 이름표가 보이는지
      if (gOn(gx, "sub")) {
        const byScript = gx?.subMode === "script";
        curCap = (byScript ? cap ?? firstCap(t) : [gx?.sub || "", gx?.subLines === 2 ? gx?.sub2 || "" : ""].filter(Boolean).join("\n")).trim();
      } else curCap = "";
      curName = Boolean(gOn(gx, "name") && gOn(gx, "sub") && gx?.name);
      const heads = gx?.headMode !== "text" ? cueHeadAt(t, posNow().line) ?? undefined : undefined;
      curHead = headInfo(gx, t, heads);
      const sig = JSON.stringify([gx || null, cap ?? null, heads ?? null]);
      const now = performance.now();
      if (sig !== gCache.sig || t !== gCache.t || now - gCache.at > 1000) {
        gCache.sig = sig; gCache.t = t; gCache.at = now; gDirty = true;
        gCache.layers = gfxItems(gx, t, false, cap, heads).map((it) => {
          const c = gPool[it.key] || (gPool[it.key] = Object.assign(document.createElement("canvas"), { width: 1920, height: 1080 }));
          const cg = c.getContext("2d")!;
          cg.clearRect(0, 0, 1920, 1080);
          it.draw(cg);
          const P = 80; // 그림자·빛 번짐 여유
          const x = Math.max(0, Math.floor(it.rect[0] - P)), y = Math.max(0, Math.floor(it.rect[1] - P));
          const r: Rect = [x, y, Math.min(1920, Math.ceil(it.rect[0] + it.rect[2] + P)) - x, Math.min(1080, Math.ceil(it.rect[1] + it.rect[3] + P)) - y];
          return { key: it.key, c, r };
        });
      }
      const o: Record<string, () => void> = {};
      for (const L of gCache.layers) o[L.key] = () => { const [x, y, w, h] = L.r; if (w > 0 && h > 0) g.drawImage(L.c, x, y, w, h, x, y, w, h); };
      return o;
    };
    const liteP = (cb: CamBox) => gfxPaint(lite(cb.gfx, prTextRef.current), capNow());
    const run = (p0: Record<string, () => void>) => {
      const p: Record<string, () => void> = { ...p0 };
      for (const m of mediaRef.current) {
        const el = mEls.current[m.id];
        if (!el) continue;
        const ok = el instanceof HTMLVideoElement ? el.readyState >= 2 : el.complete && el.naturalWidth > 0;
        if (!ok) continue;
        const W = newsWin(m.it, m.it.a ?? 16 / 9);
        p[`m:${m.id}`] = () => { g.save(); g.beginPath(); g.rect(...W.win); g.clip(); g.drawImage(el, ...W.full); g.restore(); };
      }
      const to = cueDrawRef.current.to;
      if (!sepOn) {
        for (const k of zRef.current) {
          if (k === "cue" && to) continue;
          p[k]?.();
          if (k === to) cueInto(); // 큐시트 사진은 그 창 바로 위
          if (k === "sub" && !zRef.current.includes("name")) p.name?.(); // 이름표는 메인텍스트 바로 위 층
        }
        return;
      }
      // 1) 바탕 — 배경(그리기 앞에서 이미)·더한 사진·영상 레이어(m:)만 (3단계, 2026-12-24 사장님 "소스 레이어별로")
      g = BG;
      const zs = zRef.current;
      for (const k of zs) if (k.startsWith("m:")) p[k]?.();
      // 2) 미리보기 — 바탕 위에 나머지를 [소스 선택] 순서대로 (편집창에서 깔리는 순서와 같게)
      g = G;
      G.drawImage(baseCv, 0, 0);
      wins.cam = {}; wins.scr = {};
      hits.cam = null; hits.scr = null;
      for (const k of zs) {
        if (k.startsWith("m:")) continue;
        if (k === "cue" && to) continue;
        p[k]?.();
        if (k === to) cueInto(); // 큐시트 사진은 그 창 바로 위
        if (k === "sub" && !zs.includes("name")) p.name?.(); // 이름표는 메인텍스트 바로 위 층
      }
      swEnd();
      g = BG;
      const S = sepRef.current;
      if (!S) return;
      // 3) 따로 찍는 것 — 얼굴 · 모니터 (원래 비율, 긴 쪽 1280·1920 — 크기는 녹화 시작 전에만 맞춘다) · 큐시트 자료 창
      const fitRec = (cvs: HTMLCanvasElement, v: HTMLVideoElement, max: number) => {
        if (S.t0 || !v.videoWidth || !v.videoHeight) return;
        const vw0 = v.videoWidth, vh0 = v.videoHeight;
        const W0 = vw0 >= vh0 ? max : Math.round((max * vw0) / vh0 / 2) * 2, H0 = vw0 >= vh0 ? Math.round((max * vh0) / vw0 / 2) * 2 : max;
        if (cvs.width !== W0 || cvs.height !== H0) { cvs.width = W0; cvs.height = H0; }
      };
      const coverDraw = (cx2: CanvasRenderingContext2D, cvs: HTMLCanvasElement, v: CanvasImageSource, vw: number, vh: number) => {
        const k = Math.max(cvs.width / vw, cvs.height / vh);
        cx2.drawImage(v, (cvs.width - vw * k) / 2, (cvs.height - vh * k) / 2, vw * k, vh * k);
      };
      if (S.cam && c.camera && cv.readyState >= 2) {
        fitRec(camRecCv, cv, 1280);
        if (camStillRec) coverDraw(CG, camRecCv, noCam, 1280, 720);
        else coverDraw(CG, camRecCv, cv, cv.videoWidth || camRecCv.width, cv.videoHeight || camRecCv.height);
      }
      if (S.scr && c.screen && sv.readyState >= 2) {
        fitRec(scrRecCv, sv, 1920);
        coverDraw(SG, scrRecCv, sv, sv.videoWidth || scrRecCv.width, sv.videoHeight || scrRecCv.height);
      }
      cueHit = null;
      if (S.cue) {
        QG.fillStyle = "#000";
        QG.fillRect(0, 0, 1920, 1080);
        g = QG;
        if (to) cueInto(); else if (zs.includes("cue")) cueLayer();
        g = BG;
      }
      if (!S.t0) return;
      const t = +Math.max(0, (performance.now() - S.t0) / 1000).toFixed(3);
      const logGeo = (list: RecGeo[], ge: Omit<RecGeo, "t">, last: string) => {
        const key = JSON.stringify(ge);
        if (key !== last || !list.length) list.push({ t: list.length ? t : 0, ...ge });
        return key;
      };
      lastGeo = logGeo(S.geo, winGeo("cam", camRecCv) || { hide: true }, lastGeo);
      lastSGeo = logGeo(S.sgeo, winGeo("scr", scrRecCv) || { hide: true }, lastSGeo);
      lastQGeo = logGeo(S.qgeo, cueHit ? { ...cueGeo(cueHit), ...(to ? { to } : {}) } : { hide: true }, lastQGeo);
      if (curCap !== lastCap || !S.caps.length) { lastCap = curCap; S.caps.push({ t: S.caps.length ? t : 0, text: curCap }); }
      if (curName) S.name = true;
      // 뉴스 자막 디자인 — 세팅을 바꾸면 띠·글자·색·자리가 달라진다. 바뀐 때를 적어 편집기에서 클립마다 그 모양으로 (2026-12-24 사장님 "녹화는 여러가지 했는데 1가지만 나와")
      {
        const gg = camBoxRef.current.gfx;
        const gv: Record<string, unknown> = { ...pickG(gg), pos: { sub: gg?.pos?.sub, name: gg?.pos?.name } };
        const gj = JSON.stringify(gv);
        if (gj !== S.gsl) { S.gsl = gj; S.gs.push({ t: S.gs.length ? t : 0, g: gv }); }
      }
      // 제목 자막·로고·글 — 모양이 바뀌면 그 그림을 잘라 남긴다 (그림이 새로 그려질 때만 비교)
      if (gDirty || !S.gfx.length) {
        gDirty = false;
        for (const k of GFX_KEYS) {
          const L = zs.includes(k) ? gCache.layers.find((x) => x.key === k) : undefined;
          let url = "";
          let rect: Rect = [0, 0, 0, 0];
          if (L && L.r[2] > 0 && L.r[3] > 0) {
            // 그림자 여유로 둔 빈(투명) 둘레는 잘라 낸다 — 편집창에서 고르면 칸이 글·그림에 딱 맞게 (2026-12-24 사장님)
            const [rx0, ry0, rw0, rh0] = L.r;
            const px = L.c.getContext("2d")!.getImageData(rx0, ry0, rw0, rh0).data;
            let x0 = rw0, y0 = rh0, x1 = -1, y1 = -1;
            for (let yy = 0; yy < rh0; yy++) {
              const row = yy * rw0 * 4;
              for (let xx = 0; xx < rw0; xx++) {
                if (px[row + xx * 4 + 3] > 12) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; y1 = yy; }
              }
            }
            if (x1 >= x0 && y1 >= y0) {
              rect = [rx0 + x0, ry0 + y0, x1 - x0 + 1, y1 - y0 + 1];
              const tc = Object.assign(document.createElement("canvas"), { width: rect[2], height: rect[3] });
              tc.getContext("2d")!.drawImage(L.c, rect[0], rect[1], rect[2], rect[3], 0, 0, rect[2], rect[3]);
              url = tc.toDataURL("image/png");
            }
          }
          const head = k === "head" && url && curHead ? curHead : undefined;
          const sig = head ? JSON.stringify(head) : url;
          if (S.gl[k] === sig && k in S.gl) continue;
          S.gl[k] = sig;
          S.gfx.push({ t: S.gfx.some((x) => x.key === k) ? t : 0, key: k, url, rect, ...(head ? { head } : {}) });
        }
      }
      S.camTop = zs.indexOf("cam") > zs.indexOf("sub"); // 얼굴이 메인텍스트 위 (편집창에서도 같은 순서로)
      // 층 순서는 장면마다 달라서 (원 카메라 = 자막 위) 바뀐 때를 적는다 — 마지막 순서 하나로 전부 깔려 자막이 얼굴을 덮던 것 (2026-12-24)
      const zj = zs.join(",");
      if (S.zl.at(-1)?.z.join(",") !== zj) S.zl.push({ t: S.zl.length ? t : 0, z: [...zs] });
    };
    /** 창 자리 → 편집기 레이어 자리 (화면 0~1). 원은 자르기 없이 원 가운데·지름, 네모는 자르기.
     *  그린 그림(원래 비율) → 따로 찍은 파일(녹화 시작 때 비율, 다르면 가운데 자름)의 자리 (2026-12-24 세로로 긴 카메라에서 얼굴이 크게 잘려 보이던 것) */
    const winGeo = (k: WinK, rec: HTMLCanvasElement): Omit<RecGeo, "t"> | null => {
      const hit = hits[k], wn = wins[k];
      if (!hit) return null;
      const { sw, sh } = hit;
      const FW = rec.width, FH = rec.height;
      const kf = Math.max(FW / sw, FH / sh), fw = FW / kf, fh = FH / kf;
      const sx = hit.dest[2] / sw, sy = hit.dest[3] / sh;
      const dx = hit.dest[0] + ((sw - fw) / 2) * sx, dy = hit.dest[1] + ((sh - fh) / 2) * sy, dw = fw * sx, dh = fh * sy;
      const A = hit.clip, B = wn.win || A;
      const vx = Math.max(A[0], B[0], 0), vy = Math.max(A[1], B[1], 0);
      const vw = Math.min(A[0] + A[2], B[0] + B[2], 1920) - vx, vh = Math.min(A[1] + A[3], B[1] + B[3], 1080) - vy;
      if (vw < 4 || vh < 4 || dw < 4 || dh < 4) return null;
      const R = (n: number, d = 4) => +n.toFixed(d);
      const line = (wn.lw || 0) > 0 ? { shapeLine: R(wn.lw!, 1), shapeColor: wn.lc || "#ffffff" } : {};
      const flip = wn.flip ? { flipX: true } : {};
      const ar = dw / dh;
      if (wn.circle || ((wn.r || 0) >= Math.min(vw, vh) / 2 - 1 && Math.abs(vw - vh) < 2)) {
        const d = Math.min(vw, vh), cx0 = vx + vw / 2, cy0 = vy + vh / 2;
        return { x: R(cx0 / 1920), y: R(cy0 / 1080), w: R((ar >= 1 ? d * ar : d) / 1920), shape: "circle", ...line, ...flip };
      }
      const cr = { l: R(Math.max(0, (vx - dx) / dw)), t: R(Math.max(0, (vy - dy) / dh)), r: R(Math.max(0, (dx + dw - vx - vw) / dw)), b: R(Math.max(0, (dy + dh - vy - vh) / dh)) };
      if (wn.flip) [cr.l, cr.r] = [cr.r, cr.l]; // 뒤집은 화면 — 자르기는 원본 기준
      const cut = cr.l > 0.002 || cr.t > 0.002 || cr.r > 0.002 || cr.b > 0.002;
      // 자르기와 모양(둥근 모서리)은 함께 못 쓴다 — 잘랐으면 네모, 안 잘랐으면 둥근 모서리·테두리까지
      return { x: R((dx + dw / 2) / 1920), y: R((dy + dh / 2) / 1080), w: R(dw / 1920), ...(cut ? { crop: cr } : { ...((wn.r || 0) > 2 ? { shape: "round" as const } : {}), ...line }), ...flip };
    };
    /** 큐시트 자료 창 — 화면 크기 그대로 찍은 파일에서 그 창만 잘라 */
    const cueGeo = (h: { rect: Rect; rr: number }): Omit<RecGeo, "t"> => {
      const [X, Y, W, H] = h.rect;
      const R = (n: number) => +n.toFixed(4);
      const vx = Math.max(0, X), vy = Math.max(0, Y), vw = Math.min(1920, X + W) - vx, vh = Math.min(1080, Y + H) - vy;
      const cr = { l: R(vx / 1920), t: R(vy / 1080), r: R(Math.max(0, 1 - (vx + vw) / 1920)), b: R(Math.max(0, 1 - (vy + vh) / 1080)) };
      const cut = cr.l > 0.002 || cr.t > 0.002 || cr.r > 0.002 || cr.b > 0.002;
      return { x: 0.5, y: 0.5, w: 1, ...(cut ? { crop: cr } : {}) };
    };
    const draw = () => {
      swBegin();
      g = sepOn ? BG : G;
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
      // 모니터만·카메라만 — 창 하나 (자리·자르기·안쪽 옮기기·채우기, 미리보기와 같게 2026-12-21)
      const oneDraw = (v: HTMLVideoElement, key: "scr" | "cam", cover: boolean) => {
        const cb1 = camBoxRef.current, a = vidAsp(v);
        const it = cb1.nw ? newsItems(cb1, a, a)[key] : { ...coverItem([0, 0, 1920, 1080], a), a };
        const w = newsWin(it, a), fm1 = fillRef.current?.[key];
        wins[key] = { win: w.win, r: it.r ?? 0, lw: it.lw ?? 0, lc: it.lc || cb1.color };
        g.save();
        g.beginPath();
        const rr1 = it.r ?? 0;
        g.roundRect(w.win[0], w.win[1], w.win[2], w.win[3], rr1);
        g.clip();
        if (fm1 === "contain") { g.fillStyle = "#000"; g.fillRect(...w.win); }
        if (fm1 === "blur") { g.save(); g.filter = "blur(28px) brightness(0.8)"; fit(v, ...w.win, true); g.restore(); }
        const fl1 = key === "scr" && flipCtx(g, it, w.full);
        if (key === "scr") wins.scr.flip = Boolean(fl1);
        if (v.videoWidth && Math.abs(w.full[2] / w.full[3] / a - 1) > 0.01) { g.drawImage(v, ...w.full); if (v === cv) markCam(w.full, w.full); else markScr(w.full, w.full); } // Shift로 늘린 창
        else fit(v, ...w.full, cover);
        if (fl1) g.restore();
        g.restore();
        const lw1 = it.lw ?? 0; // 모니터만·카메라만 — 창마다 정한 선만
        if (lw1 > 0) { g.lineWidth = lw1; g.strokeStyle = it.lc || cb1.color; g.beginPath(); g.roundRect(w.win[0] + lw1 / 2, w.win[1] + lw1 / 2, w.win[2] - lw1, w.win[3] - lw1, Math.max(0, Math.min(rr1, Math.min(w.win[2], w.win[3]) / 2) - lw1 / 2)); g.stroke(); }
      };
      if (m === "camera") { run({ cam: () => oneDraw(cv, "cam", true), cue: cueLayer, ...liteP(camBoxRef.current) }); return; }
      if (m === "screen") { run({ scr: () => oneDraw(sv, "scr", false), cue: cueLayer, ...liteP(camBoxRef.current) }); return; }
      if (m === "both" && !sOk) { run({ cam: () => { wins.cam = {}; fit(cv, 0, 0, 1920, 1080, true); }, cue: cueLayer, ...liteP(camBoxRef.current) }); return; }
      if (!cOk) { run({ scr: () => { wins.scr = {}; fit(sv, 0, 0, 1920, 1080, false); }, cue: cueLayer, ...liteP(camBoxRef.current) }); return; }
      // 화면 + 카메라 (배치·자리·크기는 camBoxRef, 녹화 중에 바꿔도 바로)
      const cb = camBoxRef.current;
      const sp = splitRects(cb);
      if (sp && cb.layout === "news") {
        // 뉴스 — 뒷배경(꽉 채움) 위에 둥근 창 둘 (화면·카메라 모두 창을 꽉 채우게), 선 두께만큼 테두리
        // 위 배경·아래 배경 — 레이어마다 자리·숨김 따로, 빈 곳은 검정 (2026-12-21 사장님)
        g.fillStyle = "#000";
        g.fillRect(0, 0, 1920, 1080);
        const paintBd = (id: string | undefined, col: string | undefined, R: Rect, dflt: boolean, fade = 0, bit?: NewsItem) => {
          if (R[2] <= 0 || R[3] <= 0) return;
          const im = backdropOf(id, col);
          const FB = bit ? newsWin(bit, bit.a ?? 16 / 9).full : null; // 이미지 레이어 자리 (없으면 틀에 꽉 채움)
          if (fade > 0 && im) {
            // 위 가장자리를 그러데이션으로 — 따로 그린 뒤 위쪽을 투명하게 (위 배경과 자연스럽게 이어짐)
            const Rf: Rect = [R[0], R[1] - fade / 2, R[2], R[3] + fade / 2];
            const t = (fadeCv.current ||= document.createElement("canvas"));
            if (t.width !== 1920) { t.width = 1920; t.height = 1080; }
            // 한 번 만든 그러데이션 그림은 다시 쓴다 — 바뀔 때(배경·자리·넓이)만 새로 (랙 줄이기, 2026-12-21)
            const iw0 = (im as HTMLImageElement).naturalWidth ?? (im as HTMLCanvasElement).width;
            const key = JSON.stringify([id, col, Rf, fade, iw0, FB]);
            if (fadeKey.current === key) { g.drawImage(t, 0, 0); return; }
            fadeKey.current = iw0 ? key : "";
            const tg = t.getContext("2d")!;
            tg.clearRect(0, 0, 1920, 1080);
            tg.save();
            tg.beginPath();
            tg.rect(...Rf);
            tg.clip();
            const iw = (im as HTMLImageElement).naturalWidth || (im as HTMLCanvasElement).width || 1920;
            const ih = (im as HTMLImageElement).naturalHeight || (im as HTMLCanvasElement).height || 1080;
            const kk = Math.max(Rf[2] / iw, Rf[3] / ih);
            if (FB) tg.drawImage(im, ...FB);
            else tg.drawImage(im, Rf[0] + (Rf[2] - iw * kk) / 2, Rf[1] + (Rf[3] - ih * kk) / 2, iw * kk, ih * kk);
            tg.globalCompositeOperation = "destination-in";
            const gr = tg.createLinearGradient(0, Rf[1], 0, Rf[1] + fade);
            gr.addColorStop(0, "rgba(0,0,0,0)");
            gr.addColorStop(1, "rgba(0,0,0,1)");
            tg.fillStyle = gr;
            tg.fillRect(...Rf);
            tg.restore();
            g.drawImage(t, 0, 0);
            return;
          }
          g.save();
          g.beginPath();
          g.rect(...R);
          g.clip();
          if (im) {
            const iw = (im as HTMLImageElement).naturalWidth || (im as HTMLCanvasElement).width || 1920;
            const ih = (im as HTMLImageElement).naturalHeight || (im as HTMLCanvasElement).height || 1080;
            const kk = Math.max(R[2] / iw, R[3] / ih);
            if (FB) g.drawImage(im, ...FB);
            else g.drawImage(im, R[0] + (R[2] - iw * kk) / 2, R[1] + (R[3] - ih * kk) / 2, iw * kk, ih * kk);
          } else if (dflt) { g.fillStyle = "#0c1730"; g.fillRect(...R); }
          g.restore();
        };
        const win = (rc: Rect, paint: () => void, wi?: NewsItem) => {
          const rr = wi?.r ?? 0, lw = wi?.lw ?? 0, lc = wi?.lc ?? "#ffffff"; // 창 모양·선은 창마다만 — 예전 전체 값(초록 선 등)이 새 창에 묻어나지 않게 (2026-12-21)
          g.save();
          g.beginPath();
          g.roundRect(rc[0], rc[1], rc[2], rc[3], rr);
          g.clip();
          g.fillStyle = "#000";
          g.fillRect(rc[0], rc[1], rc[2], rc[3]);
          paint();
          g.restore();
          if (lw > 0) {
            g.lineWidth = lw;
            g.strokeStyle = lc;
            g.beginPath();
            g.roundRect(rc[0] + lw / 2, rc[1] + lw / 2, rc[2] - lw, rc[3] - lw, Math.max(0, Math.min(rr, Math.min(rc[2], rc[3]) / 2) - lw / 2));
            g.stroke();
          }
        };
        const its = newsItems(cb, vidAsp(sv), vidAsp(cv));
        const ws = newsWin(its.scr, vidAsp(sv)), wc = newsWin(its.cam, vidAsp(cv));
        const byB = newsBandTop(ws.win, wc.win);
        if (!cb.bgOff) paintBd(cb.bd, cb.bdColor, bgRect(cb, byB), true, 0, cb.bgR);
        if (cb.bd2 && !cb.bg2Off) paintBd(cb.bd2, cb.bd2Color, bg2Rect(cb, newsBandTop(ws.win, wc.win)), false, cb.bgOff ? 0 : cb.bgFade ?? 0, cb.bg2R); // 아래 배경
        // 채우기 — 잘라서(기본: 원본 자리 그대로) · 비율 유지(검은 여백) · 흐린 배경
        const fillIn = (v: HTMLVideoElement, w: { full: Rect; win: Rect }, m: FillMode | undefined, cv0: boolean, wi?: NewsItem) => {
          // 채우기 = 창 안 뒷바탕(검정·흐림)만, 화면은 늘 창 안 자리(Ctrl+끌기) 그대로 (2026-12-21)
          if (m === "contain") { g.fillStyle = "#000"; g.fillRect(...w.win); }
          if (m === "blur") { g.save(); g.filter = "blur(28px) brightness(0.8)"; fit(v, ...w.win, true); g.restore(); }
          const fl = flipCtx(g, wi, w.full);
          if (v === sv) wins.scr.flip = Boolean(fl);
          if (v.videoWidth && Math.abs(w.full[2] / w.full[3] / vidAsp(v) - 1) > 0.01) { g.drawImage(v, ...w.full); if (v === cv) markCam(w.full, w.full); else markScr(w.full, w.full); } // Shift로 늘린 창
          else fit(v, ...w.full, cv0);
          if (fl) g.restore();
        };
        const fm = fillRef.current;
        const hd = hideRef.current;
        run({ scr: () => { if (!hd.scr) { wins.scr = { win: ws.win, r: its.scr.r ?? 0, lw: its.scr.lw ?? 0, lc: its.scr.lc ?? "#ffffff" }; win(ws.win, () => fillIn(sv, ws, fm?.scr, false, its.scr), its.scr); } }, cam: () => { if (!hd.cam) { wins.cam = { win: wc.win, r: its.cam.r ?? 0, lw: its.cam.lw ?? 0, lc: its.cam.lc ?? "#ffffff" }; win(wc.win, () => fillIn(cv, wc, fm?.cam, true), its.cam); } }, cue: cueLayer, ...gfxPaint(cb.gfx, cb.gfx?.subMode === "script" ? capNow() : undefined) }); // 로고·헤드라인·이름표·자막
        return;
      }
      if (sp) {
        // 반반 — 화면·카메라 모두 칸을 꽉 채우게 (가운데 기준, 넘치는 곳은 잘라냄 — 검은 띠 없이, 사장님 2026-10-17), 사이에 선
        let two = 0;
        const divider = () => {
          if (++two < 2 || cb.line <= 0) return; // 화면·카메라 둘 다 그린 뒤에 사이 선
          g.fillStyle = cb.color;
          if (cb.layout === "lr") g.fillRect(splitPos(cb) - cb.line / 2, 0, cb.line, 1080);
          else g.fillRect(0, splitPos(cb) - cb.line / 2, 1920, cb.line);
        };
        run({
          scr: () => {
            // 반반 — 칸을 꽉 채우게 (넘치는 곳은 잘라냄)
            const [X, Y, W, H] = sp.scr;
            const [dx, dy, dw, dh] = panRect(sp.scr, sv.videoWidth || 1920, sv.videoHeight || 1080, cb);
            g.save();
            g.beginPath();
            g.rect(X, Y, W, H);
            g.clip();
            g.drawImage(sv, dx, dy, dw, dh);
            g.restore();
            wins.scr = { win: sp.scr };
            markScr([dx, dy, dw, dh], sp.scr);
            divider();
          },
          cam: () => { wins.cam = { win: sp.cam }; fit(cv, ...sp.cam, true, cb.cz ?? 1, cb.kx ?? 0.5, cb.ky ?? 0.5); divider(); },
          cue: cueLayer,
          ...liteP(cb),
        });
        return;
      }
      const pipCam = () => {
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
        // 얼굴 자리 — 작은 원·네모 (확대·안쪽 옮기기는 편집기에서 뺀 자리로)
        wins.cam = { win: [cx - r, cy - r, r * 2, r * 2], circle: cb.shape === "circle", r: cb.shape === "circle" ? r : CAM_ROUND, lw: cb.line, lc: cb.color };
        markCam([cx - (cw * kk) / 2, cy - (ch * kk) / 2, cw * kk, ch * kk], [cx - r, cy - r, r * 2, r * 2], camStillRec ? 1280 : cw, camStillRec ? 720 : ch);
        if (cb.line > 0) {
          g.lineWidth = cb.line;
          g.strokeStyle = cb.color;
          camPath(g, cb, cb.line / 2);
          g.stroke();
        }
      };
      run({ scr: () => { wins.scr = {}; fit(sv, 0, 0, 1920, 1080, false, cb.sz, cb.sx, cb.sy); }, cam: pipCam, cue: cueLayer, ...liteP(cb) });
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
    // 레이어별 녹화 — 녹화는 바탕(+소리)·얼굴 따로 (미리보기는 합친 화면 그대로)
    sepRef.current = sepOn ? { base: new MediaStream([...baseCv.captureStream(30).getVideoTracks(), ...(audio ? audio.getAudioTracks() : [])]), cam: new MediaStream([...camRecCv.captureStream(30).getVideoTracks(), ...(audio ? audio.getAudioTracks().map((tr) => tr.clone()) : [])]) /* 소리도 — 카메라가 편집창 메인 클립 (2026-12-24) ·  모니터로 시작해 녹화 중에 카메라 세팅으로 바꿔도 얼굴이 남게 — 늘 찍는다 (2026-12-24) */, scr: scrRecCv.captureStream(30), cue: cueRecCv.captureStream(30), sgeo: [], qgeo: [], geo: [], caps: [], name: false, t0: 0, gfx: [], gl: {}, zl: [], gs: [], gsl: "", sw: [] } : null;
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
      const S = sepRef.current;
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
      const r = new MediaRecorder(S ? S.base : stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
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
      // 얼굴 · 모니터 · 큐시트 자료 — 따로 한 파일씩 (소리 없이). 셋을 함께 굽느라 가벼운 VP8 로
      sideRec.current = [];
      if (S) {
        const smime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm";
        const NAME = { cam: "카메라", scr: "모니터", cue: "큐시트 자료" } as const;
        for (const k of ["cam", "scr", "cue"] as const) {
          const st = S[k];
          if (!st) continue;
          const tk2 = await b.record.start(NAME[k], { dir: saveDir || undefined, fileName: fileName.trim() ? `${fileName.trim()} ${NAME[k]}` : undefined });
          const cm = k === "cam" && st.getAudioTracks().length && MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") ? "video/webm;codecs=vp8,opus" : smime;
          const cr = new MediaRecorder(st, { mimeType: cm, videoBitsPerSecond: k === "cam" ? 4_000_000 : 6_000_000 });
          const box = { k, r: cr, token: tk2, writes: Promise.resolve() };
          cr.ondataavailable = (e) => {
            if (!e.data.size) return;
            const blob = e.data;
            box.writes = box.writes.then(async () => { await b.record.chunk(tk2, await blob.arrayBuffer()); }).catch(() => {});
          };
          sideRec.current.push(box);
        }
      }
      r.start(1000);
      for (const x of sideRec.current) x.r.start(1000);
      if (S) { S.geo = []; S.sgeo = []; S.qgeo = []; S.caps = []; S.gfx = []; S.gl = {}; S.gs = []; S.gsl = ""; S.sw = []; S.name = false; S.t0 = performance.now(); }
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
    const sides = sideRec.current;
    sideRec.current = [];
    const S = sepRef.current;
    await Promise.all([
      new Promise<void>((res) => {
        r.onstop = () => res();
        r.stop();
      }),
      ...sides.map((x) => (x.r.state !== "inactive" ? new Promise<void>((res) => { x.r.onstop = () => res(); x.r.stop(); }) : null)),
    ]);
    // 마지막 조각까지 다 쓴 뒤에 파일을 닫는다 (느린 PC에서는 0.4초로 모자랐다)
    await new Promise((res) => setTimeout(res, 100));
    await writes.current;
    for (const x of sides) await x.writes;
    stopAll();
    try {
      const item = await b.record.stop(token.current);
      // 레이어별 녹화 — 얼굴 파일·얼굴 자리·메인텍스트 글을 함께 넘긴다 (편집창에서 얼굴 옮기기·자막 고치기)
      if (S) {
        // 한 번도 안 나온 것은 빈 파일 — 내 자료에서 뺀다
        const out: Partial<Record<"cam" | "scr" | "cue", { item: LibItem; geo: RecGeo[] }>> = {};
        for (const x of sides) {
          let it2: LibItem | undefined;
          try { it2 = await b.record.stop(x.token); } catch {}
          const geo = x.k === "cam" ? S.geo : x.k === "scr" ? S.sgeo : S.qgeo;
          if (!it2) continue;
          if (x.k !== "cam" && !geo.some((g0) => !g0.hide)) { void b.lib.remove(it2.id).catch(() => {}); continue; } // 카메라는 메인 클립이라 늘 남긴다
          out[x.k] = { item: it2, geo };
        }
        item.rec = { cam: out.cam?.item, geo: out.cam ? S.geo : [], scr: out.scr, cue: out.cue, caps: S.caps.some((x) => x.text) ? S.caps : [], name: S.name, camTop: Boolean(S.camTop), gfx: S.gfx.some((x) => x.url) ? S.gfx : [], z: [...zRef.current], ...(S.zl.length > 1 ? { zt: S.zl } : {}), ...(S.gs.length > 1 ? { gst: S.gs } : {}), ...(S.sw.length ? { sw: S.sw } : {}) };
        S.t0 = 0;
      }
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
  useEffect(() => { if (bigWin) void registerFontDoc(bigWin.root.ownerDocument).then(() => setLogoVer((v) => v + 1)); }, [bigWin]); // 녹화 창에도 받은 글꼴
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
    if (!mini) return; // 작은 녹화 창만 — 큰 창 소리 칸은 막대(AnBar)가 따로 잰다 (녹화 창 전체를 다시 그리지 않게, 2026-12-21)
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
    <RecordMini clip={manCue && !(curScene.cueOff ?? true) && recFiles.some((f) => (f.slot ?? 0) > 0) ? { n: cueMan, prev: () => manStep(-1), next: () => manStep(1) } : undefined} mode={mode} setMode={setMode} stream={outVideo.current} sec={sec} levels={levels}
      micVol={micVol} micMuted={micMuted} setMicVol={setMicVol} setMicMuted={setMicMuted}
      pcVol={pcVol} pcMuted={pcMuted} setPcVol={setPcVol} setPcMuted={setPcMuted} onStop={() => void stop()} onBig={goBig} onTiny={b.record.tiny ? goTiny : undefined} />
    </div>,
    mini.root,
  );
  // 저장 중 화면 — 맨 끝에서 돌려준다 (중간에서 돌려주면 그 뒤의 훅이 빠져 "Rendered fewer hooks" 오류, 2026-12-21)
  const savingEl = phase !== "saving" ? null : <div style={{ ...DARK_VARS, display: "contents" }}><Modal title=""><Working title="녹화 파일을 저장하는 중…" detail={dirShown ? `${dirShown} 폴더에 저장하고 바로 편집 화면으로 가요` : "PC에 저장하고 바로 편집 화면으로 가요"} /></Modal></div>;
  const split = mode === "both" ? splitRects(camBox) : null; // 반반·뉴스 배치면 화면·카메라 칸
  const news = Boolean(split) && camBox.layout === "news";
  const camFill = news ? curScene.fit?.cam : undefined;
  const newsR = "0px"; // 뉴스 창 둥글기 (미리보기 너비 비율)
  const oneK: "scr" | "cam" | null = mode === "both" || vert916 ? null : mode === "camera" ? "cam" : "scr"; // 창 하나인 세팅
  const lvK: "scr" | "cam" = oneK || "scr"; // liveVid 에 나오는 것
  /** 뉴스 배치에서 눈을 끈 창 — 그 창만 안 그리고 배경·다른 창은 그대로 (2026-12-21 사장님) */
  const hidK = (k: "scr" | "cam") => mode === "both" && news && Boolean(k === "scr" ? curScene.hideScr : curScene.hideCam);
  hideRef.current = { scr: hidK("scr"), cam: hidK("cam") };
  const mAvail = (m: MediaL) => liveM(m) || recFiles.some((x) => x.id === m.fid);
  mediaRef.current = (curScene.media || []).filter((m) => !m.hide && mAvail(m));
  // 카메라·모니터를 하나 더 — 따로 영상 줄기를 열어 둔다 (보이는 것만, 바뀐 것만 다시)
  const mStreams = useRef<Record<string, { dev: string; st: MediaStream }>>({});
  const [mVer, setMVer] = useState(0);
  const liveKey = JSON.stringify((curScene.media || []).filter((m) => liveM(m) && !m.hide).map((m) => [m.id, m.kind, m.dev || ""]));
  useEffect(() => {
    let dead = false;
    const want = (JSON.parse(liveKey) as [string, string, string][]);
    for (const [id, o] of Object.entries(mStreams.current)) if (!want.some(([w, , d]) => w === id && d === o.dev)) { o.st.getTracks().forEach((t) => t.stop()); delete mStreams.current[id]; }
    void (async () => {
      for (const [id, kind, dev] of want) {
        if (dead || mStreams.current[id]) continue;
        try {
          const st = kind === "cam"
            ? isCamPhoto(dev) ? await camPhotoStream(dev) : await navigator.mediaDevices.getUserMedia({ video: dev ? { deviceId: { exact: dev }, width: 1280, height: 720 } : { width: 1280, height: 720 }, audio: false })
            : await screenStream(dev, 30, false);
          if (dead) { st.getTracks().forEach((t) => t.stop()); return; }
          mStreams.current[id] = { dev, st };
          setMVer((v) => v + 1);
        } catch { /* 못 열면 그 레이어는 검게 */ }
      }
      if (!dead && want.some(([, k]) => k === "scr")) void b.record.choose(monOf(source)).catch(() => {}); // 작은 막대·프롬프터는 원래 모니터에
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey]);
  useEffect(() => () => { for (const o of Object.values(mStreams.current)) o.st.getTracks().forEach((t) => t.stop()); mStreams.current = {}; }, []);
  /** [소스 추가] 모니터·카메라가 이미 있으면 — 하나 더 (맨 위, 가운데 반 크기) */
  const addLive = (k: "cam" | "scr") => {
    const sid = curScene.id, id = Date.now().toString(36);
    const dev = k === "cam" ? cam : sources.find((x) => x.id !== source)?.id || source;
    const name = k === "cam" ? (isCamPhoto(dev) ? "사진" : cams.find((x) => x.deviceId === dev)?.label || "기본 카메라") : sources.find((x) => x.id === dev)?.name || "모니터";
    const m: MediaL = { id, fid: "", name, kind: k, dev, it: { x: 480, y: 270, h: 540, c: [0, 0, 0, 0], a: 16 / 9 } };
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id !== sid ? x : { ...x, media: [...(x.media || []), m], ...(x.layers ? { layers: [`m:${id}`, ...x.layers] } : {}) })) }));
    setSrcMenu(false); setSlotSel(null); setSrcCue(false); setSrcGfx(null); setSrcBg(false); setNewsSel(null); setGSel(null);
    setMSel(`m:${id}`);
  };
  useEffect(() => { if (srcGfx || srcBg || slotSel || srcCue || newsSel) setMSel(null); }, [srcGfx, srcBg, slotSel, srcCue, newsSel]);
  const mOf = (key: string) => (curScene.media || []).find((m) => `m:${m.id}` === key);
  const patchMedia = (id: string, p: Partial<MediaL> | null) => {
    const sid = curScene.id;
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id !== sid ? x : { ...x, media: p === null ? (x.media || []).filter((m) => m.id !== id) : (x.media || []).map((m) => (m.id === id ? { ...m, ...p } : m)) })) }));
  };
  /** [소스 추가] 사진·동영상 — 맨 위에 새 레이어로 (가운데 반 크기, 비율 그대로) */
  const addMedia = async (fs0: RecFile[]) => {
    const sid = curScene.id;
    const add: MediaL[] = [];
    for (const [i, f0] of fs0.entries()) {
      const a = await new Promise<number>((ok) => {
        if (f0.kind === "image") { const im = new Image(); im.onload = () => ok(im.naturalWidth / Math.max(1, im.naturalHeight) || 16 / 9); im.onerror = () => ok(16 / 9); im.src = f0.url; }
        else { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => ok(v.videoWidth / Math.max(1, v.videoHeight) || 16 / 9); v.onerror = () => ok(16 / 9); v.src = f0.url; }
      });
      const h = a > 16 / 9 ? 960 / a : 540, w = h * a;
      add.push({ id: `${Date.now().toString(36)}${i}`, fid: f0.id, name: f0.name, kind: f0.kind, it: { x: (1920 - w) / 2 + i * 40, y: (1080 - h) / 2 + i * 40, h, c: [0, 0, 0, 0], a } });
    }
    if (!add.length) return;
    const keys = add.map((m) => `m:${m.id}`).reverse();
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id !== sid ? x : { ...x, media: [...(x.media || []), ...add], ...(x.layers ? { layers: [...keys, ...x.layers] } : {}) })) }));
    setSlotSel(null); setSrcCue(false); setSrcGfx(null); setSrcBg(false); setNewsSel(null); setGSel(null);
    setMSel(`m:${add[add.length - 1].id}`);
  };
  const newsIts = news ? newsItems(camBox, vidAsp(liveVid.current), vidAsp(camVid.current)) : oneK ? itemsOf(camBox) : null;
  const newsW = newsIts ? { scr: newsWin(newsIts.scr, newsAsp("scr")), cam: newsWin(newsIts.cam, newsAsp("cam")) } : null;
  /** 스위처 작은 화면 — 녹화 전에는 그 세팅의 대략적인 화면 모양(창 윤곽)을 빨간 선으로 (2026-12-24 사장님 "대략적인 윤곽 빨간선으로") */
  const outlineOf = (sc: RecScene): { r: Rect; rr: number }[] => {
    const b0 = withArr(camBoxRef.current, sc), eff = sceneEff(sc);
    const as = vidAsp(liveVid.current), ac = vidAsp(camVid.current);
    const full: Rect = [0, 0, 1920, 1080];
    const out: { r: Rect; rr: number }[] = [];
    if (eff === "both") {
      const sp = splitRects(b0);
      if (sp && b0.layout === "news") {
        const its = newsItems(b0, as, ac);
        if (!sc.hideScr) out.push({ r: newsWin(its.scr, as).win, rr: its.scr.r ?? 0 });
        if (!sc.hideCam) out.push({ r: newsWin(its.cam, ac).win, rr: its.cam.r ?? 0 });
      } else if (sp) out.push({ r: sp.scr, rr: 0 }, { r: sp.cam, rr: 0 });
      else out.push({ r: full, rr: 0 }, { r: [b0.cx - b0.r, b0.cy - b0.r, b0.r * 2, b0.r * 2], rr: b0.r });
    } else if (b0.nw) {
      const its = newsItems(b0, as, ac);
      out.push(eff === "camera" ? { r: newsWin(its.cam, ac).win, rr: its.cam.r ?? 0 } : { r: newsWin(its.scr, as).win, rr: its.scr.r ?? 0 });
    } else out.push({ r: full, rr: 0 });
    for (const m of sc.media || []) if (!m.hide) out.push({ r: newsWin(m.it, m.it.a ?? 16 / 9).win, rr: m.it.r ?? 0 });
    return out;
  };
  const drawOutline = (el: HTMLCanvasElement, sc: RecScene, label: string) => {
    const x = el.getContext("2d");
    if (!x) return;
    const k = el.width / 1920;
    x.fillStyle = "#17181c"; x.fillRect(0, 0, el.width, el.height);
    x.strokeStyle = "#ef4444"; x.lineWidth = 5;
    try {
      for (const o of outlineOf(sc)) {
        const [rx, ry, rw, rh] = o.r.map((v) => v * k);
        const L = Math.max(2.5, rx), T = Math.max(2.5, ry), R = Math.min(el.width - 2.5, rx + rw), B = Math.min(el.height - 2.5, ry + rh);
        if (R <= L || B <= T) continue;
        x.beginPath();
        x.roundRect(L, T, R - L, B - T, Math.max(0, Math.min(o.rr * k, (R - L) / 2, (B - T) / 2)));
        x.stroke();
      }
    } catch { /* 모양을 못 구하면 이름만 */ }
    x.fillStyle = "rgba(229,231,235,.8)"; x.font = "700 34px Pretendard, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(label, el.width / 2, el.height / 2 - 16);
  };
  // 빈 곳 빗금 자리 — 창 안에서 화면이 못 덮은 곳 + (모니터만·카메라만) 판에서 창이 못 덮은 곳. 미리보기에만 (2026-12-21 사장님)
  const holes = ([wx, wy, ww, wh]: Rect, [fx, fy, fw, fh]: Rect): Rect[] => {
    const L = Math.max(wx, fx), T = Math.max(wy, fy), R = Math.min(wx + ww, fx + fw), B = Math.min(wy + wh, fy + fh);
    if (R <= L || B <= T) return [[wx, wy, ww, wh]];
    const out: Rect[] = [];
    if (T > wy + 0.5) out.push([wx, wy, ww, T - wy]);
    if (B < wy + wh - 0.5) out.push([wx, B, ww, wy + wh - B]);
    if (L > wx + 0.5) out.push([wx, T, L - wx, B - T]);
    if (R < wx + ww - 0.5) out.push([R, T, wx + ww - R, B - T]);
    return out;
  };
  const hatch: ["scr" | "cam", Rect][] = !newsW || phase !== "setup" ? [] : (["scr", "cam"] as const).filter((key) => (oneK ? key === oneK : key !== "cam" || camLive) && !curScene.fit?.[key] && !hidK(key)).flatMap((key) => [
    ...holes(newsW[key].win, newsW[key].full),
    ...(oneK ? holes([0, 0, 1920, 1080], newsW[key].win) : []),
  ].map((rc): ["scr" | "cam", Rect] => [key, rc]));
  // 반전 미리보기 — 자르기를 반대쪽으로 바꿔 놓고 뒤집으면 보이는 창 자리는 그대로, 안의 화면만 뒤집힌다 (녹화와 같게)
  const flipC = (it: NewsItem): NewsItem => (it.fh || it.fv ? { ...it, c: [it.fh ? it.c[2] : it.c[0], it.fv ? it.c[3] : it.c[1], it.fh ? it.c[0] : it.c[2], it.fv ? it.c[1] : it.c[3]] } : it);
  const flipT = (it: NewsItem) => (it.fh || it.fv ? `scale(${it.fh ? -1 : 1}, ${it.fv ? -1 : 1})` : undefined);
  const wRcss = (it?: NewsItem) => (it?.r !== undefined ? `${(it.r / 1920) * 100}cqw` : newsR); // 창마다 모서리
  const cropCss = (it: NewsItem) => `inset(${it.c[1] * 100}% ${it.c[2] * 100}% ${it.c[3] * 100}% ${it.c[0] * 100}% round ${wRcss(it)})`;
  const chip = (on: boolean): React.CSSProperties => ({ height: 34, padding: "0 12px", borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.selText : C.sub, fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 });
  // 아래 판 한 칸 (OBS 독처럼) — 작은 제목 줄 + 내용
  const [inkOn, setInkOn] = useState(false); // 판서 켜짐 (판서 · 저장 머리줄 단추)
  const [inkVer, setInkVer] = useState(0);
  const dock = (title: string, kids: React.ReactNode, right?: React.ReactNode) => (
    <div style={{ minWidth: 0, borderRadius: 8, border: `1px solid ${C.line}`, background: C.card, overflow: "hidden" }}>
      <div style={{ padding: "8px 12px", borderBottom: `1px solid ${C.line}`, fontSize: 13, fontWeight: 800, color: C.sub, display: "flex", alignItems: "center", gap: 8 }}><span style={{ flex: 1 }}>{title}</span>{right}</div>
      <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 14 }}>{kids}</div>
    </div>
  );
  // 장면 목록 칸 (OBS처럼) — 누르면 그 장면으로(녹화 중에도), 두 번 누르면 이름 고치기, 아래 ＋ 삭제 ↑ ↓
  /** 지금 자리들 (캔버스 px) — 영역 그리기 때 빨간 테두리로 */
  // 한 번 그릴 때 한 번만 계산 — 미리보기·잠금 표시·붙는 자리에서 여러 번 불러서 느려졌다 (2026-12-21)
  const rgMemo: { r?: { k: string; name: string; rect: Rect }[]; n?: { k: string; name: string; rect: Rect }[] } = {};
  const regionsNow = (raw = false): { k: string; name: string; rect: Rect }[] => {
    const hit = raw ? rgMemo.r : rgMemo.n;
    if (hit) return [...hit];
    const v = regionsCalc(raw);
    if (raw) rgMemo.r = v; else rgMemo.n = v;
    return [...v];
  };
  const regionsCalc = (raw: boolean): { k: string; name: string; rect: Rect }[] => {
    const out: { k: string; name: string; rect: Rect }[] = [];
    if (!raw) {
      const r0 = regionsNow(true), sl = scnSlots;
      for (const r of r0) { const x = sl.find((y) => y.put === r.k); out.push(x ? { ...r, name: `${x.name} · ${r.name}` } : r); }
      for (const x of sl) if (!x.put || !r0.some((r) => r.k === x.put)) out.push({ k: `slot:${x.id}`, name: x.put ? x.name : `${x.name} · 비어 있음`, rect: x.rect });
      return out;
    }
    const nm = (k: "scr" | "cam") => srcRows.find((r) => r.k === k)?.title || (k === "scr" ? "화면" : "카메라");
    if (mode !== "camera" && !hidK("scr")) out.push({ k: "scr", name: nm("scr"), rect: newsW ? newsW.scr.win : split ? split.scr : [0, 0, 1920, 1080] });
    if (mode !== "screen" && !hidK("cam")) out.push({ k: "cam", name: nm("cam"), rect: newsW ? newsW.cam.win : split ? split.cam : mode === "camera" ? [0, 0, 1920, 1080] : [camBox.cx - camBox.r, camBox.cy - camBox.r, camBox.r * 2, camBox.r * 2] });
    if (cueOnNow) out.push({ k: "cue", name: xName, rect: curScene.cueR || out.find((r) => r.k === "scr")?.rect || [0, 0, 1920, 1080] });
    if (gfxShow) for (const it of gfxItems(gxNow, pr.text, true)) out.push({ k: it.key, name: gfxRows.find((x) => x[0] === it.key)?.[1] || it.key, rect: it.rect });
    for (const m of curScene.media || []) if (!m.hide && mAvail(m)) out.push({ k: `m:${m.id}`, name: m.name || (m.kind === "image" ? "이미지" : m.kind === "video" ? "동영상" : m.kind === "cam" ? "카메라" : "모니터"), rect: newsWin(m.it, m.it.a ?? 16 / 9).win });
    // 위 배경·아래 배경 — 맨 아래 레이어 (2026-12-21 사장님)
    if (news && newsW && mode === "both") {
      const bgs: { k: string; name: string; rect: Rect }[] = [];
      const byN = newsBandTop(newsW.scr.win, newsW.cam.win);
      if (!camBox.bgOff) bgs.push({ k: "bg", name: camBox.bd2 ? "위 배경" : "배경", rect: bgRect(camBox, byN) });
      const R2 = bg2Rect(camBox, byN);
      if (camBox.bd2 && !camBox.bg2Off && R2[3] > 0) bgs.push({ k: "bg2", name: "아래 배경", rect: R2 });
      out.unshift(...bgs);
    }
    return out;
  };
  const startDraw = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || drawMenu) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    const win = el.ownerDocument.defaultView || globalThis.window;
    const bx = el.getBoundingClientRect();
    const at = (ev: { clientX: number; clientY: number }) => [Math.min(1920, Math.max(0, ((ev.clientX - bx.left) / bx.width) * 1920)), Math.min(1080, Math.max(0, ((ev.clientY - bx.top) / bx.height) * 1080))];
    const [x0, y0] = at(e);
    let last: Rect = [x0, y0, 0, 0];
    const mv = (ev: PointerEvent) => {
      const [x1, y1] = at(ev);
      last = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
      setDrawRect(last);
    };
    const up = () => {
      win.removeEventListener("pointermove", mv);
      win.removeEventListener("pointerup", up);
      setDrawRect(null);
      if (last[2] > 30 && last[3] > 20) addSlot(last.map(Math.round) as Rect);
    };
    win.addEventListener("pointermove", mv);
    win.addEventListener("pointerup", up);
  };
  /** 그린 네모 = 바로 「레이아웃 N」 (넣을 것은 오른쪽 [레이아웃]에서, 2026-12-20 사장님) */
  const addSlot = (R: Rect) => {
    const used = new Set(scnSlots.map((x) => x.name));
    let k = 1;
    while (used.has(`레이아웃 ${k}`)) k++;
    const id = `l${Date.now().toString(36)}`;
    setSlots((l) => [...l, { id, name: `레이아웃 ${k}`, rect: R }]);
    lastSlot.current = id;
    setView("src", "big"); // 추가되면 [레이아웃 보기]로 (2026-12-20 사장님)
    setSlotSel(id); setSrcGfx(null); setSrcBg(false);
  };
  /** 레이아웃 N 의 지금 자리 — 넣은 것이 있으면 그 소스 자리 */
  const slotRect = (sl: RecSlot): Rect => (sl.put && regionsNow(true).find((r) => r.k === sl.put)?.rect) || sl.rect;
  /** 레이아웃 N 에 넣기 — 그 자리로 옮기고, 같은 것이 다른 레이아웃에 있었으면 거기선 뺀다 */
  const fillSlot = (id: string, k: "scr" | "cam" | GKey | null) => {
    const sl = scnSlots.find((x) => x.id === id);
    if (!sl) return;
    const R = slotRect(sl);
    if (k) putRegion(k, R);
    setSlots((l) => l.map((x) => (x.id === id ? { ...x, rect: R, put: k || undefined, items: k && !(x.items || []).includes(k) ? [...(x.items || (x.put ? [x.put] : [])), k] : x.items } : x.put === k && k ? { ...x, rect: slotRect(x), put: undefined } : x)));
  };
  /** 레이아웃 목록에서 하나 빼기 — 보이던 것이면 다음 것을 보이게 */
  const dropFromSlot = (id: string, k: SlotPut) => {
    const sl = scnSlots.find((x) => x.id === id);
    if (!sl) return;
    const rest = (sl.items || (sl.put ? [sl.put] : [])).filter((x) => x !== k);
    if (sl.put === k) {
      const nx = rest[0];
      if (nx) fillSlot(id, nx);
      else fillSlot(id, null);
    }
    setSlots((l) => l.map((x) => (x.id === id ? { ...x, items: rest.length ? rest : undefined } : x)));
  };
  /** 그린 네모(R)에 넣기 — 화면·카메라는 그 자리·크기로(기본 배치 카메라는 원, 나머지는 뉴스 배치 창), 자막·로고는 그 자리·높이로 */
  const putRegion = (k: "scr" | "cam" | GKey | "cue" | "bg" | "bg2", R: Rect, join = false) => {
    setDrawMenu(null);
    if (k === "cue") { patchScene({ cueR: R }); return; }
    if (k === "bg" || k === "bg2") { if (!join) undoRef.current.at = 0; const a = bgAsp(k); setCamBox({ ...camBoxRef.current, [k === "bg" ? "bgR" : "bg2R"]: { ...coverItem(R, a), a } }); return; }
    if (!join) undoRef.current.at = 0; // join: 여러 개 함께 옮길 때 되돌리기 한 번으로 // 영역 하나 = 되돌리기 한 번 (잇달아 넣어도 따로)
    if (k === "scr" || k === "cam") {
      if (!srcOn(k)) addSource(k); // 없던 소스면 넣고 (화면 + 카메라가 된다)
      const b0 = camBoxRef.current;
      if (k === "cam" && b0.layout === "pip") {
        setCamBox({ ...b0, cx: R[0] + R[2] / 2, cy: R[1] + R[3] / 2, r: Math.max(40, Math.min(R[2], R[3]) / 2) });
        return;
      }
      // 뉴스 배치(창을 마음대로 두는 틀)로 — 다른 창은 지금 자리 그대로
      const base = b0.layout === "news" || modeRef.current !== "both" ? b0 : { ...b0, layout: "news" as const, nw: undefined, swap: false };
      const cur = itemsOf(base);
      const a = newsAsp(k);
      const it: NewsItem = { ...coverItem(R, a), a, ...winSty(cur[k]) };
      setCamBox({ ...base, nw: k === "scr" ? { scr: it, cam: cur.cam } : { scr: cur.scr, cam: it } });
      return;
    }
    const g0 = camBoxRef.current.gfx;
    const on = { ...(g0?.off || {}), [k]: false };
    const it = gfxItems({ ...(g0 || {}), off: on }, pr.text, true).find((x) => x.key === k);
    const p0 = gPos(g0, k);
    const sNew = it && it.rect[3] > 0 ? Math.min(5, Math.max(0.2, (p0.s * R[3]) / it.rect[3])) : p0.s;
    // 보이는 상자(R) → 자리: 자른 만큼 전체 자리를 되짚고, 그래픽 기준점과 전체 자리의 차이(배율에 비례)를 뺀다
    const F = it?.full || it?.rect || R, c = p0.c || [0, 0, 0, 0], f = sNew / p0.s;
    const fx = R[0] - c[0] * F[2] * f, fy = R[1] - c[1] * F[3] * f;
    const offx = (F[0] - p0.x) / p0.s, offy = (F[1] - p0.y) / p0.s;
    setGfx({ off: on, pos: { ...(g0?.pos || {}), [k]: { x: Math.round(fx - offx * sNew), y: Math.round(fy - offy * sNew), s: sNew, ...(p0.c ? { c: p0.c } : {}) } } });
  };
  /** 그래픽 Alt+변 끌기 = 자르기, Ctrl+끌기 = 안쪽 옮기기 — 카메라 창과 같게 (2026-12-21 사장님) */
  const gfxCropPan = (e: React.PointerEvent, k: GKey, hx: number, hy: number) => {
    const st = stage.current;
    if (!st) return;
    const win = (e.currentTarget as HTMLElement).ownerDocument.defaultView || globalThis.window;
    e.preventDefault();
    selGfx(k);
    setGSel(k);
    const kk = 1920 / st.getBoundingClientRect().width;
    const g0 = camBoxRef.current.gfx;
    const it = gfxItems(gxNow, pr.text, true).find((i) => i.key === k);
    if (!it) return;
    const p0 = gPos(g0, k), c0 = p0.c || ([0, 0, 0, 0] as [number, number, number, number]), F = it.full || it.rect, V = it.rect;
    const crop = Boolean(hx || hy);
    if (crop) setCropHint({ k, hx, hy });
    const x0 = e.clientX, y0 = e.clientY;
    const cl = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) * kk, dy = (ev.clientY - y0) * kk;
      let [l, t, r, b] = c0, x = p0.x, y = p0.y;
      if (crop) {
        if (hx < 0) l = cl((V[0] + dx - F[0]) / F[2], 0, 0.95 - r);
        if (hx > 0) r = cl((F[0] + F[2] - (V[0] + V[2] + dx)) / F[2], 0, 0.95 - l);
        if (hy < 0) t = cl((V[1] + dy - F[1]) / F[3], 0, 0.95 - b);
        if (hy > 0) b = cl((F[1] + F[3] - (V[1] + V[3] + dy)) / F[3], 0, 0.95 - t);
      } else {
        // 보이는 상자는 그대로, 안의 그래픽만 — 자른 만큼만 움직인다
        const mx = cl(dx, -c0[2] * F[2], c0[0] * F[2]), my = cl(dy, -c0[3] * F[3], c0[1] * F[3]);
        l = c0[0] - mx / F[2]; r = c0[2] + mx / F[2]; t = c0[1] - my / F[3]; b = c0[3] + my / F[3];
        x = p0.x + mx; y = p0.y + my;
      }
      const g1 = camBoxRef.current.gfx;
      setGfx({ pos: { ...(g1?.pos || {}), [k]: { ...p0, x, y, c: okCrop([l, t, r, b]) } } });
    };
    const up = () => {
      setCropHint(null);
      setSnapLn(null);
      win.removeEventListener("pointermove", mv);
      win.removeEventListener("pointerup", up);
    };
    win.addEventListener("pointermove", mv);
    win.addEventListener("pointerup", up);
  };
  // 자석 자리 — 판 끝·가운데·3등분·안전 영역(5%) + 다른 상자들의 끝·가운데 (2026-12-21 사장님: 일일이 맞추지 않아도 딱 붙게)
  const snapTargets = (skip: string[]) => {
    const tx = [0, 960, 1920, 640, 1280, 96, 1824], ty = [0, 540, 1080, 360, 720, 54, 1026];
    for (const o of regionsNow()) if (!skip.includes(o.k)) { const [ox, oy, ow, oh] = o.rect; tx.push(ox, ox + ow / 2, ox + ow); ty.push(oy, oy + oh / 2, oy + oh); }
    return { tx, ty };
  };
  const [snapLn, setSnapLn] = useState<{ gx: number[]; gy: number[] } | null>(null);
  const [lyDrag, setLyDrag] = useState<{ k: string; rect: Rect; gx: number[]; gy: number[]; others?: Record<string, Rect> } | null>(null);
  /** [레이아웃 보기] 상자 끌기 — move: 옮기기, size: 크기. 놓으면 그 자리로 (영역 그리기와 같은 넣기) */
  const dragLy = (k: string, rect: Rect, how: "move" | "size" | [number, number]) => (e: React.PointerEvent<HTMLElement>) => {
    const hd: [number, number] | null = how === "move" ? null : how === "size" ? [1, 1] : how; // 끄는 변: -1 왼쪽·위, 1 오른쪽·아래, 0 그대로
    if (e.button !== 0 || lockRef.current.includes(k)) return;
    e.stopPropagation();
    // 창(뉴스 배치 · 모니터만 · 카메라만)은 창 끌기로 — Alt+변 끌기 = 자르기, Ctrl+끌기 = 안쪽 옮기기, 그냥 크기는 자른 것 그대로 (2026-12-21 사장님)
    if ((k === "scr" || k === "cam" || k === "bg" || k === "bg2" || k.startsWith("m:")) && (newsW || k.startsWith("m:")) && multi.length === 0) { const [hx, hy] = (hd || [0, 0]) as [-1 | 0 | 1, -1 | 0 | 1]; dragNews(e, k, hx, hy); return; }
    if ((GFX_KEYS as string[]).includes(k) && multi.length === 0 && ((hd && e.altKey) || (!hd && (e.ctrlKey || e.metaKey)))) { gfxCropPan(e, k as GKey, hd?.[0] || 0, hd?.[1] || 0); return; }
    const own = scnSlots.find((x) => x.put === k);
    const rowK = own ? `slot:${own.id}` : k;
    const prim = slotSel ? `slot:${slotSel}` : bgSel ? bgK : srcGfx || sel;
    if ((e.ctrlKey || e.metaKey) && !hd) { toggleMulti(rowK, prim); return; }
    // 함께 고른 것 가운데 하나를 끌면 모두 함께 옮긴다 (고른 것은 그대로)
    const group = multi.length > 0 && (multi.includes(rowK) || rowK === prim);
    const regOf = (rk: string) => { if (!rk.startsWith("slot:")) return rk; const sl = scnSlots.find((x) => `slot:${x.id}` === rk); return sl?.put && regionsNow(true).some((r) => r.k === sl.put) ? sl.put : rk; };
    const mates = group && !hd ? regionsNow().filter((r) => r.k !== k && [...multi, prim].map(regOf).includes(r.k)) : [];
    if (group) { /* 고른 것 그대로 */ }
    else if (k.startsWith("slot:")) { setSlotSel(k.slice(5)); setSrcGfx(null); setSrcBg(false); }
    else if (own) { setSlotSel(own.id); setSrcGfx(null); setSrcBg(false); }
    else { setSlotSel(null); setSrcCue(k === "cue"); if (k === "cue") { setSrcGfx(null); setSrcBg(false); } else if (k === "scr" || k === "cam") { setSrcSel(k); setSrcGfx(null); setSrcBg(false); } else if (k === "bg" || k === "bg2") { setSrcGfx(null); setGSel(null); setNewsSel(null); setSrcBg(true); setBgK(k); } else { setSrcGfx(k as GKey); setGSel(k as GKey); setSrcBg(false); } }
    if (!group) setMulti([]);
    if (phase !== "setup") return;
    e.preventDefault();
    const el = (e.currentTarget as HTMLElement).closest("[data-ly]") as HTMLElement | null;
    if (!el) return;
    const win = el.ownerDocument.defaultView || globalThis.window;
    const bx = el.getBoundingClientRect();
    const kx = 1920 / bx.width, ky = 1080 / bx.height, x0 = e.clientX, y0 = e.clientY;
    let last = rect, moved = false;
    // 포토샵 가이드처럼 — 판 가장자리·가운데, 다른 상자의 가장자리·가운데에 착 붙는다 (Alt 누르면 안 붙음)
    const { tx: TX, ty: TY } = snapTargets([k, ...mates.map((m) => m.k)]);
    const SND = 14 * kx; // 화면에서 14px 안이면 붙는다
    const snap = (vals: number[], tg: number[]) => {
      let b: { d: number; t: number } | null = null;
      for (const v of vals) for (const t of tg) { const d = t - v; if (Math.abs(d) <= SND && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, t }; }
      return b;
    };
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) * kx, dy = (ev.clientY - y0) * ky;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      let [x, y, w, h] = rect;
      // 한 변 끌기 — 반대 변은 그대로 (작아도 40×24)
      const side = (p: number, l: number, d: number, dir: number, min: number): [number, number] => (dir === 1 ? [p, Math.max(min, l + d)] : dir === -1 ? [Math.min(p + l - min, p + d), Math.max(min, l - d)] : [p, l]);
      if (!hd) { x += dx; y += dy; } else { [x, w] = side(x, w, dx, hd[0], 40); [y, h] = side(y, h, dy, hd[1], 24); }
      const gx: number[] = [], gy: number[] = [];
      if (!ev.altKey) {
        const sx = !hd ? snap([x, x + w / 2, x + w], TX) : hd[0] === 1 ? snap([x + w], TX) : hd[0] === -1 ? snap([x], TX) : null;
        const sy = !hd ? snap([y, y + h / 2, y + h], TY) : hd[1] === 1 ? snap([y + h], TY) : hd[1] === -1 ? snap([y], TY) : null;
        if (sx) { if (!hd) x += sx.d; else if (hd[0] === 1) w += sx.d; else { x += sx.d; w -= sx.d; } gx.push(sx.t); }
        if (sy) { if (!hd) y += sy.d; else if (hd[1] === 1) h += sy.d; else { y += sy.d; h -= sy.d; } gy.push(sy.t); }
      }
      // 배경 = 이미지 레이어 — 모서리를 끌면 비율 그대로 커지고 작아진다 (Shift: 마음대로, 2026-12-21 사장님)
      if ((k === "bg" || k === "bg2") && hd && hd[0] && hd[1] && !ev.shiftKey && rect[3] > 0) {
        const ra = rect[2] / rect[3];
        h = w / ra;
        if (hd[1] === -1) y = rect[1] + rect[3] - h;
        gy.length = 0;
      }
      last = [x, y, w, h];
      const ox = x - rect[0], oy = y - rect[1];
      setLyDrag({ k, rect: last, gx, gy, others: mates.length ? Object.fromEntries(mates.map((m) => [m.k, [m.rect[0] + ox, m.rect[1] + oy, m.rect[2], m.rect[3]] as Rect])) : undefined });
    };
    const up = () => {
      win.removeEventListener("pointermove", mv);
      win.removeEventListener("pointerup", up);
      setLyDrag(null);
      const R = last.map(Math.round) as Rect;
      if (!moved) return;
      const ox = R[0] - rect[0], oy = R[1] - rect[1];
      const all: [string, Rect][] = [[k, R], ...mates.map((m): [string, Rect] => [m.k, [Math.round(m.rect[0] + ox), Math.round(m.rect[1] + oy), m.rect[2], m.rect[3]]])];
      const slotMv: Record<string, Rect> = {};
      all.forEach(([kk, RR], i) => { if (kk.startsWith("slot:")) slotMv[kk.slice(5)] = RR; else putRegion(kk as "scr" | "cam" | GKey | "cue" | "bg" | "bg2", RR, i > 0); });
      if (Object.keys(slotMv).length) setSlots((l) => l.map((x) => (slotMv[x.id] ? { ...x, rect: slotMv[x.id] } : x)));
    };
    win.addEventListener("pointermove", mv);
    win.addEventListener("pointerup", up);
  };
  /** [초기값] — 지금 세팅을 처음 모양으로: 소스·이름·숨김·순서·배치·창/카메라/자막 자리 (세팅 이름은 그대로). 자리는 Ctrl+Z 로 되돌릴 수 있다 */
  // 세팅 오른쪽 클릭 — [지금 설정 저장] · [저장한 설정으로 초기화] · [처음 설정으로 초기화] (2026-12-21 사장님)
  const saveScene = (id: string) => {
    const s = scn.list.find((x) => x.id === id);
    if (!s) return;
    const { saved: _o, ...snap } = s;
    void _o;
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === id ? { ...x, saved: JSON.parse(JSON.stringify(snap)) as RecScene } : x)) }));
  };
  const restoreScene = (id: string) => {
    const s = scn.list.find((x) => x.id === id);
    if (!s?.saved || !confirm(`${s.name}을(를) 저장한 설정으로 되돌릴까요?`)) return;
    const n: RecScene = { ...JSON.parse(JSON.stringify(s.saved)), id: s.id, name: s.name, src: s.src, cam: s.cam, saved: s.saved };
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === id ? n : x)) }));
    if (id !== curScene.id) return;
    setMode(sceneEff(n));
    setSrcGfx(null);
    setSrcBg(false);
    setNewsSel(null);
    undoRef.current.at = 0;
    setCamBox(withArr(camBoxRef.current, n));
  };
  const factoryScene = (id: string) => {
    const s = scn.list.find((x) => x.id === id);
    if (!s || !confirm(`${s.name}을(를) 초기세팅으로 되돌릴까요?`)) return;
    if (id === curScene.id) { resetScene(); return; }
    const d = SCENE_DEFAULT[id] || { mode: "screen" as RecMode };
    const n: RecScene = { id, name: s.name, mode: d.mode, layout: d.layout, look: d.look, arr: { nw: d.look ? presetNw(d.look) : undefined, gst: {} }, src: s.src, cam: s.cam, ar: s.ar, saved: s.saved };
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === id ? n : x)) }));
  };
  const resetScene = () => {
    const d = SCENE_DEFAULT[curScene.id] || { mode: "screen" as RecMode };
    const n: RecScene = { id: curScene.id, name: curScene.name, mode: d.mode, layout: d.layout, look: d.look, arr: { nw: d.look ? presetNw(d.look) : undefined, gst: {} }, src: curScene.src, cam: curScene.cam, ar: curScene.ar, saved: curScene.saved };
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === n.id ? n : x)) }));
    setMode(sceneEff(n));
    setSrcGfx(null);
    setSrcBg(false);
    setSrcSel(d.mode === "camera" ? "cam" : "scr");
    const b0 = camBoxRef.current;
    undoRef.current.at = 0;
    setCamBox({ ...b0, layout: d.layout || b0.layout, nw: d.look ? presetNw(d.look) : undefined, swap: false, sp: 0.5, cx: CAM_DEFAULT.cx, cy: CAM_DEFAULT.cy, r: CAM_DEFAULT.r, bgR: undefined, bg2R: undefined, gfx: { ...(b0.gfx || {}), looks: undefined, band: undefined, noBand: undefined, headLines: undefined, subLines: undefined, cols: undefined, color: undefined, pos: {} } });
  };
  const pickScene = (id: string) => {
    const s = scn.list.find((x) => x.id === id);
    if (!s) return;
    // 녹화 전에도 전환 모양을 미리 보기 — 미리보기 판에 디졸브·밀어내기·와이프 (2026-12-24 사장님 "디졸브 작동 안됨")
    const tr = swTrRef.current, el = pvBox.current;
    if (phase === "setup" && el && tr.k !== "cut" && id !== scn.cur) {
      const W0 = el.clientWidth, H0 = el.clientHeight;
      const off = tr.dir === "r" ? `${-W0}px 0` : tr.dir === "u" ? `0 ${H0}px` : tr.dir === "d" ? `0 ${-H0}px` : `${W0}px 0`;
      const kf: Keyframe[] = tr.k === "dissolve" ? [{ opacity: 0 }, { opacity: 1 }] : tr.k === "push" ? [{ translate: off }, { translate: "0 0" }] : [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }];
      // 판 자체를 움직이면 옆 칸 위로 넘어가 보인다 (2026-12-24 사장님 "밀어내기 와이프 할 때 왜 위로 보여") — 판 안의 것만 움직여 판 밖은 잘리게
      // transform 대신 translate — 판 안 것들의 가운데 맞춤(transform)을 건드리지 않게
      const opt = { duration: tr.d * 1000, easing: "ease-in-out" };
      if (tr.k === "push") for (const ch of Array.from(el.children) as HTMLElement[]) { try { ch.animate(kf, opt); } catch {} }
      else try { el.animate(kf, opt); } catch {}
    }
    setScn((o) => ({ ...o, cur: id }));
    setMode(sceneEff(s));
    const t = withArr(camBoxRef.current, s); // 그 세팅의 배치·자리로
    if (arrKey(t) !== arrKey(camBoxRef.current)) setCamBox(t);
    if (s.src && s.mode !== "camera" && sources.some((x) => x.id === s.src)) setSource(s.src);
    // 카메라 — 그 세팅에 저장된 것. 저장된 게 없으면 앞 세팅의 사진(캐릭터 등)을 이어 쓰지 말고 진짜 카메라로 (2026-12-21 사장님 "세팅2 처음 화면이 캐릭터")
    if (s.mode !== "screen" && phase === "setup") { const real = cams.find((x) => !isCamPhoto(x.deviceId))?.deviceId; const want = s.cam || (isCamPhoto(cam) && real ? real : undefined); if (want) setCam(want); }
  };
  // 스위처 — 숫자 키 1~9 로 그 번호 세팅으로 (글 칸에서는 글자 그대로, 2026-12-24 사장님)
  const pickSceneRef = useRef(pickScene);
  pickSceneRef.current = pickScene;
  useEffect(() => {
    const w = stage.current?.ownerDocument.defaultView || window;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      const sc = m ? scnRef.current.list[Number(m[1]) - 1] : undefined;
      if (!sc) return;
      e.preventDefault();
      if (sc.id !== scnRef.current.cur) pickSceneRef.current(sc.id);
    };
    w.addEventListener("keydown", onKey);
    return () => w.removeEventListener("keydown", onKey);
  }, []);
  // ＋ — 고르는 칸 없이 바로 「세팅 N」(화면). 이름은 두 번 눌러 고치고, 카메라는 장면 목록 ＋로 (2026-12-20 사장님)
  // [세팅 추가] — 이름 쓰는 창이 먼저 뜨고, 이름을 쓰고 [추가]하면 만든다 (2026-12-20 사장님)
  const [sceneNew, setSceneNew] = useState<string | null>(null);
  const [sceneNewAr, setSceneNewAr] = useState<"16:9" | "9:16">("16:9");
  const addScene = () => {
    const used = new Set(scn.list.map((x) => x.name));
    let k = scn.list.length + 1;
    while (used.has(`세팅 ${k}`)) k++;
    setSceneNewAr("16:9");
    setSceneNew(`세팅 ${k}`);
  };
  const makeScene = (name: string) => {
    setSceneNew(null);
    const v = name.trim();
    if (!v) return;
    const n: RecScene = { id: `s${Date.now().toString(36)}`, name: v, mode: "screen", ar: sceneNewAr === "9:16" ? "9:16" : undefined };
    setScn((o) => ({ list: [...o.list, n], cur: n.id }));
    setMode(n.mode);
  };
  const delScene = () => {
    if (scn.list.length <= 1) return;
    const i = scn.list.findIndex((x) => x.id === curScene.id);
    const rest = scn.list.filter((x) => x.id !== curScene.id);
    pickScene(rest[Math.min(i, rest.length - 1)].id);
    setScn((o) => ({ ...o, list: o.list.filter((x) => x.id !== curScene.id) }));
  };
  const moveScene = (d: -1 | 1) => setScn((o) => {
    const i = o.list.findIndex((x) => x.id === o.cur), j = i + d;
    if (i < 0 || j < 0 || j >= o.list.length) return o;
    const l = [...o.list];
    [l[i], l[j]] = [l[j], l[i]];
    return { ...o, list: l };
  });
  // 소스 목록 — 장면의 화면·카메라 소스를 바꾼다 (지금 녹화기는 화면 하나 + 카메라 하나까지)
  useEffect(() => {
    if (phase !== "setup") return;
    const want = curScene.ar === "9:16" ? "9:16" : undefined;
    if (camBoxRef.current.ar !== want) setCamBox({ ...camBoxRef.current, ar: want });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curScene.id, curScene.ar, phase]);
  const patchScene = (p: Partial<RecScene>) => {
    const n = { ...curScene, ...p };
    setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === curScene.id ? n : x)) }));
    setMode(sceneEff(n));
  };
  const srcOn = (k: "scr" | "cam") => sceneHas(curScene, k);
  const sel: "scr" | "cam" = srcOn(srcSel) ? srcSel : srcOn("scr") ? "scr" : "cam";
  const addSource = (k: "scr" | "cam" | "file") => {
    setSrcMenu(false);
    const want = k === "cam" ? "cam" : "scr";
    if (!srcOn(want)) patchScene({ mode: "both", hideScr: want === "scr" ? undefined : curScene.hideScr, hideCam: want === "cam" ? undefined : curScene.hideCam });
    setSrcSel(want);
    
    if (k === "file") setTimeout(() => recFilePick.current?.click(), 0); // 속성 칸(파일 고르기 칸)이 열린 다음에
  };
  fillRef.current = newsG || oneK ? curScene.fit : undefined;
  /** 고른 것 지우기 — [휴지통] 단추·Delete 키 (지웠으면 true) */
  delFn.current = () => {
    if (phase !== "setup" || gEdit) return false;
    if (mSel) { patchMedia(mSel.slice(2), null); setMSel(null); return true; }
    if (slotSel) { const id = slotSel; setSlots((l) => l.filter((x) => x.id !== id)); setSlotSel(null); return true; }
    if (srcCue) { patchScene({ cueOff: true }); setSrcCue(false); return true; }
    if (bgSel) return false;
    if (srcGfx) {
      const k = srcGfx;
      if (k === "txt") setGfx({ txt: undefined });
      else if (gOn(camBoxRef.current.gfx, k)) gfxEye(k);
      setSrcGfx(null); setGSel(null);
      return true;
    }
    if (curScene.mode !== "both") return false;
    delSource();
    return true;
  };
  const delSource = () => {
    if (curScene.mode !== "both") return; // 소스는 하나는 있어야
    patchScene(sel === "scr" ? { mode: "camera", hideScr: undefined, hideCam: undefined } : { mode: "screen", hideScr: undefined, hideCam: undefined });
  };
  const eyeSource = (k: "scr" | "cam") => {
    const key = k === "scr" ? "hideScr" : "hideCam";
    const hidden = !curScene[key];
    if (hidden && sceneEff(curScene) !== "both") return; // 보이는 게 하나뿐이면 끌 수 없음
    patchScene({ [key]: hidden || undefined }); // 세팅마다 따로 (2026-12-21 사장님)
  };
  const scrFile = isFileSrc(source) ? recFiles.find((x) => x.id === source) : undefined;
  /** 큐시트 자료 번호들 — 대본의 #01… 과 넣어 둔 자료 번호 */
  const cueNums0 = [...new Set([...scriptCues(pr.text).filter((c) => c.kind === "media" && (c.n ?? 0) > 0).map((c) => c.n!), ...recFiles.map((f) => f.slot ?? 0).filter((n) => n > 0)])];
  // 1번부터 빠짐없이 — 없는 번호는 빈칸으로 (2026-12-21 사장님 "큐시트 번호대로, 없으면 번호만 블랭크")
  const cueNums = cueNums0.length ? Array.from({ length: Math.min(99, Math.max(...cueNums0)) }, (_, i) => i + 1) : [];
  // 소스 이름은 장면마다 (두 번 눌러 고침, 비우면 종류 이름) · 순서는 목록에서만 (카메라는 늘 화면 위에 겹쳐 녹화)
  const srcRows0: { k: "scr" | "cam"; icon: string; type: string; name: string; hide: boolean }[] = [
    ...(srcOn("scr") ? [{ k: "scr" as const, icon: scrFile ? (scrFile.kind === "image" ? "image" : "video") : "screen", type: scrFile ? (scrFile.kind === "image" ? "이미지" : "미디어 소스") : "모니터 캡쳐",
      name: scrFile ? `#${String(scrFile.slot ?? 0).padStart(2, "0")} ${scrFile.name}` : sources.find((x) => x.id === source)?.name || "", hide: Boolean(curScene.hideScr) }] : []),
    ...(srcOn("cam") ? [{ k: "cam" as const, icon: "camera", type: isCamPhoto(cam) ? "카메라 대신 사진" : "카메라",
      name: isCamPhoto(cam) ? camPhotos[Number(cam.slice(6))]?.name || "" : cams.find((x) => x.deviceId === cam)?.label || "기본 카메라", hide: Boolean(curScene.hideCam) }] : []),
  ];
  // 이름은 들어 있는 것 그대로 — 모니터 · 카메라 (2026-12-21 사장님: 화면 1·2·3 대신)
  const srcRows = (curScene.camFirst ? [...srcRows0].reverse() : srcRows0).map((r) => ({ ...r, title: (r.k === "scr" ? curScene.scrName : curScene.camName) || (r.k === "cam" ? "카메라" : scrFile ? r.type : "모니터") }));
  const xKind = !xSrc ? "큐시트 자료" : xSrc === "cam" ? "카메라" : isFileSrc(xSrc) ? (recFiles.find((f) => f.id === xSrc)?.kind === "image" ? "이미지" : "동영상") : "모니터 캡쳐";
  const xWhat = !xSrc ? (cueNums.length ? `자료 ${cueNums.length}개` : "번호별 자료") : xSrc === "cam" ? cams.find((x) => x.deviceId === cam)?.label || "기본 카메라" : isFileSrc(xSrc) ? recFiles.find((f) => f.id === xSrc)?.name || "" : sources.find((x) => x.id === xSrc)?.name || "";
  const xName = xKind;
  // 자막·로고 줄 — 모든 장면에 같이 (녹화 그래픽은 하나). 눈 = 켜기·끄기, 속성 = 글 고치기·로고 바꾸기
  const gfxRows: [GKey, string, string][] = [["head", "제목 자막", "text"], ["sub", "메인텍스트", "sub"], ["logo", "로고", "image"], ...(camBox.gfx?.txt !== undefined ? [["txt", "텍스트", "text"] as [GKey, string, string]] : [])];
  const bgSel = srcBg && mode === "both";
  // [소스 선택] 줄 순서 = 앞뒤 순서. 위가 앞 (OBS처럼, 2026-12-20 사장님) — 배경은 늘 맨 뒤
  const NAT_TOP = [...(curScene.media || []).map((m) => `m:${m.id}`).reverse(), ...(mode === "both" && camBox.layout === "pip" ? ["cam"] : []), "logo", "head", "txt", "name", "sub", "cue", ...(curScene.camFirst ? ["scr", "cam"] : ["cam", "scr"]), "bg"];
  const layerKeys = (() => {
    const have = [...gfxRows.map((x) => x[0] as string), ...(!(curScene.cueOff ?? true) ? ["cue"] : []), ...srcRows.map((r) => r.k as string), ...(curScene.media || []).map((m) => `m:${m.id}`), ...(mode === "both" ? ["bg"] : [])];
    const ord = curScene.layers || [];
    const rank = (k: string) => { if (k === "bg") return 1e6; if (k === "bg2") return 1e6 - 1; const i = ord.indexOf(k); return i >= 0 ? i : 1000 + NAT_TOP.indexOf(k); };
    return have.sort((a, b) => rank(a) - rank(b));
  })();
  const zBottom = [...layerKeys].reverse().filter((k) => k !== "bg" && k !== "bg2"); // 아래 → 위
  zRef.current = zBottom;
  const zOf = (k: string) => 1 + Math.max(0, zBottom.indexOf(k)); // 미리보기 겹침 (1~8, 잡는 자리는 13~ 위)
  const gfxEye = (k: GKey) => {
    const on = gOn(camBoxRef.current.gfx, k);
    setGfx({ off: { ...(camBoxRef.current.gfx?.off || {}), [k]: on } });
  };
  const gfxEdit = (k: GKey) => {
    if (k === "logo") return pickLogo();
    if (k === "head") return editHead(1);
    openTxt(k, k === "sub" ? "sub" : k === "txt" ? "txt" : undefined);
  };
  const moveSource = (d: -1 | 1) => {
    if (srcRows.length < 2) return;
    const i = srcRows.findIndex((r) => r.k === sel);
    if (i + d < 0 || i + d > 1) return;
    patchScene({ camFirst: !curScene.camFirst || undefined });
  };
  const sceneFoot = (on: boolean): React.CSSProperties => ({ width: 30, height: 28, padding: 0, border: 0, borderRadius: 4, background: "transparent", color: on ? C.text : C.dim, fontSize: 16, fontWeight: 700, fontFamily: FONT, cursor: on ? "pointer" : "default", display: "inline-flex", alignItems: "center", justifyContent: "center" });
  // 칸마다 [큰 화면 보기 | 리스트 보기] (2026-12-20 사장님, 이 PC에 저장)
  const [dockView, setDockView] = useState<Record<string, "big" | "list">>(() => {
    try {
      const o = JSON.parse(localStorage.getItem("gsv:recDockView") || "{}");
      return o && typeof o === "object" ? o : {};
    } catch {
      return {};
    }
  });
  const viewOf = (k: string, d: "big" | "list" = "list") => dockView[k] || d;
  const setView = (k: string, v: "big" | "list") => setDockView((o) => {
    const n = { ...o, [k]: v };
    try {
      localStorage.setItem("gsv:recDockView", JSON.stringify(n));
    } catch {}
    return n;
  });
  const viewBtns = (k: string, d: "big" | "list" = "list", names?: [string, string]) => (
    <span style={{ display: "inline-flex", gap: 2, flexShrink: 0 }}>
      {((names ? ["list", "big"] : ["big", "list"]) as ("big" | "list")[]).map((v) => {
        const on = viewOf(k, d) === v;
        return (
          <button key={v} type="button" title={v === "big" ? "큰 화면 보기" : "리스트 보기"} onClick={() => setView(k, v)} style={{ minWidth: 24, height: 20, padding: names ? "0 7px" : 0, border: 0, borderRadius: 3, background: on ? C.sel : "transparent", color: on ? C.selText : C.dim, fontSize: names ? 11.5 : 13, fontWeight: 700, lineHeight: "20px", cursor: "pointer", fontFamily: FONT, whiteSpace: "nowrap" }}>{names ? (v === "big" ? names[1] : names[0]) : v === "big" ? "▦" : "☰"}</button>
        );
      })}
    </span>
  );
  const propList = viewOf("prop", "big") === "list";
  const dockHead = (title: React.ReactNode, k: string, d: "big" | "list" = "list", names?: [string, string], extra?: React.ReactNode) => (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 8px 6px 12px", borderBottom: `1px solid ${C.line}`, fontSize: 13, fontWeight: 800, color: C.sub }}>
      <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
      {extra}
      {viewBtns(k, d, names)}
    </div>
  );
  /** 세팅 모양 작은 그림 — 회색: 화면, 파랑: 카메라 */
  const sceneShape = (s: RecScene, on: boolean) => {
    const box = (st: React.CSSProperties): React.CSSProperties => ({ position: "absolute", borderRadius: 2, ...st });
    const scr = on ? "#9ca3af" : "#6b7280", camC = on ? C.accent : "#9ca3af", lay = s.layout || "pip";
    return (
      <span style={{ position: "relative", display: "block", width: "100%", aspectRatio: "16 / 9", background: "#111", borderRadius: 3, overflow: "hidden" }}>
        {s.mode === "screen" && <span style={box({ inset: 3, background: scr })} />}
        {s.mode === "camera" && <span style={box({ inset: 3, background: camC })} />}
        {s.mode === "both" && lay === "pip" && <><span style={box({ inset: 3, background: scr })} /><span style={box({ right: 6, bottom: 6, width: "24%", aspectRatio: "1", borderRadius: "50%", background: camC })} /></>}
        {s.mode === "both" && (lay === "lr" || lay === "tb") && <><span style={box({ left: 3, top: 3, bottom: 3, width: "calc(50% - 4px)", background: scr })} /><span style={box({ right: 3, top: 3, bottom: 3, width: "calc(50% - 4px)", background: camC })} /></>}
        {s.mode === "both" && lay === "news" && (() => {
          // 뉴스 배치(좌우 반반·작은 원 포함) — 실제 창 자리·모양 그대로 작게 (2026-12-21 사장님)
          const cb = s.id === curScene.id ? camBox : null;
          const its = cb ? itemsOf(cb) : s.arr?.nw || newsItems({ ...CAM_DEFAULT, layout: "news" } as CamBox);
          const pc = (r: Rect) => ({ left: `${(r[0] / 19.2).toFixed(2)}%`, top: `${(r[1] / 10.8).toFixed(2)}%`, width: `${(r[2] / 19.2).toFixed(2)}%`, height: `${(r[3] / 10.8).toFixed(2)}%` });
          const win = (k: "scr" | "cam") => {
            const it = its[k], w = newsWin(it, it.a ?? 16 / 9).win, rr = it.r ?? 0;
            const round = rr >= Math.min(w[2], w[3]) / 2 - 1 ? "50%" : rr > 0 ? 3 : 1;
            return <span key={k} style={box({ ...pc(w), background: k === "scr" ? scr : camC, borderRadius: round, ...(it.lw ? { boxShadow: `0 0 0 1px ${it.lc || "#fff"}` } : {}) })} />;
          };
          const hid = (k: "scr" | "cam") => Boolean(k === "scr" ? s.hideScr : s.hideCam);
          const order: ("scr" | "cam")[] = s.camFirst ? ["cam", "scr"] : ["scr", "cam"]; // 아래 → 위
          return <><span style={box({ inset: 0, background: on ? "#2b4a8a" : "#26324a", borderRadius: 3, overflow: "hidden" })} />{order.filter((k) => !hid(k)).map(win)}</>;
        })()}
      </span>
    );
  };
  const sceneDock = (
    <div style={{ minWidth: 0, minHeight: 0, borderRadius: 8, border: `1px solid ${C.line}`, background: C.card, overflow: "hidden", display: "flex", flexDirection: "column", position: "relative" }}>
      {dockHead("세팅", "set")}
      <div style={viewOf("set") === "big"
        ? { flex: 1, padding: 6, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 6, alignContent: "start", minHeight: 0, overflow: "auto" }
        : { flex: 1, padding: 4, display: "flex", flexDirection: "column", gap: 2, minHeight: 0, overflow: "auto" }}>
        {scn.list.map((s) => {
          if (viewOf("set") === "big") {
            // 큰 화면 — 배치 그림 + 이름
            const on = s.id === curScene.id;
            return (
              <div key={s.id} {...dnd("set", s.id, dropScene, true)} onContextMenu={(e) => openCtx(e, sceneMenu(s.id), { kind: "scene", key: s.id })} onClick={() => pickScene(s.id)} onDoubleClick={() => phase === "setup" && setSceneRen(s.id)} title="누르면 이 세팅으로 · 두 번 누르면 이름 고치기 · 끌어서 순서 바꾸기"
                style={{ minWidth: 0, padding: 5, borderRadius: 5, border: `2px solid ${on ? C.accent : "transparent"}`, background: on ? C.accentDim : "transparent", cursor: "pointer", display: "flex", flexDirection: "column", gap: 4, ...dropMark("set", s.id, true) }}>
                {sceneShape(s, on)}
                {sceneRen === s.id ? (
                  <input autoFocus defaultValue={s.name} maxLength={40} onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v) setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === s.id ? { ...x, name: v } : x)) })); setSceneRen(""); }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") setSceneRen(""); }}
                    style={{ ...input, height: 28, fontSize: 13 }} />
                ) : (
                  <span style={{ fontSize: 13, fontWeight: on ? 800 : 600, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</span>
                )}
                <span style={{ fontSize: 11, color: C.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.mode === "both" ? `모니터 + 카메라 · ${lookName(s)}` : sceneModeName(s.mode)}{s.ar === "9:16" ? " · 9:16" : ""}</span>
              </div>
            );
          }
          const on = s.id === curScene.id;
          return sceneRen === s.id ? (
            <input key={s.id} autoFocus defaultValue={s.name} maxLength={40}
              onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v) setScn((o) => ({ ...o, list: o.list.map((x) => (x.id === s.id ? { ...x, name: v } : x)) })); setSceneRen(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") setSceneRen(""); }}
              style={{ ...input, height: 34, fontSize: 14 }} />
          ) : (
            <button key={s.id} type="button" {...dnd("set", s.id, dropScene)} onContextMenu={(e) => openCtx(e, sceneMenu(s.id), { kind: "scene", key: s.id })} onClick={() => pickScene(s.id)} onDoubleClick={() => phase === "setup" && setSceneRen(s.id)} title="누르면 이 세팅으로 · 두 번 누르면 이름 고치기 · 끌어서 순서 바꾸기"
              style={{ ...dropMark("set", s.id), display: "flex", alignItems: "center", gap: 6, minWidth: 0, height: 34, padding: "0 10px", border: 0, borderRadius: 4, background: on ? C.sel : "transparent", color: on ? C.selText : C.text, fontSize: 14, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</span>
              <span style={{ fontSize: 11.5, opacity: 0.7, whiteSpace: "nowrap" }}>{s.mode === "both" ? `모니터 + 카메라 · ${lookName(s)}` : sceneModeName(s.mode)}{s.ar === "9:16" ? " · 9:16" : ""}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "4px 6px", borderTop: `1px solid ${C.line}` }}>
        <button type="button" title="세팅 추가" disabled={phase !== "setup"} onClick={addScene} style={{ ...sceneFoot(phase === "setup"), width: "auto", padding: "0 8px 0 4px", gap: 3, fontSize: 12.5 }}><Icon name="plus" size={16} />세팅 추가</button>
        <button type="button" title={scn.list.length > 1 ? "고른 세팅 삭제" : "세팅은 하나는 있어야 해요"} disabled={phase !== "setup" || scn.list.length <= 1} onClick={delScene} style={sceneFoot(phase === "setup" && scn.list.length > 1)}><Icon name="trash" size={16} /></button>
        <span style={{ flex: 1 }} />
        <button type="button" title="위로" onClick={() => moveScene(-1)} style={sceneFoot(true)}>↑</button>
        <button type="button" title="아래로" onClick={() => moveScene(1)} style={sceneFoot(true)}>↓</button>
      </div>
    </div>
  );
  // [세팅 추가] 이름 창 — 녹화 창 전체 위 가운데 (2026-12-20 사장님 "작게 말고 전체화면에서")
  // 오른쪽 누르기 메뉴 — 세팅·레이아웃 줄, 레이아웃 보기 상자 (2026-12-20 사장님)
  type CtxItem = { label: string; run?: () => void; off?: boolean; red?: boolean; check?: boolean; sub?: CtxItem[]; hint?: string; /** 칸 제목 (누를 수 없음) */ head?: boolean; /** 색 견본 */ swatch?: string; /** 옆에 뜨는 조절판 (눌러도 메뉴가 안 닫힘) */ panel?: () => React.ReactNode; /** 눌러도 메뉴를 닫지 않음 (적용되는 것을 보며 계속 고르게) */ stay?: boolean; /** 펼친 메뉴 안에서 누르면 닫음 */ close?: boolean } | "-";
  // src — 열 때 만든 목록 대신 그릴 때마다 지금 값으로 다시 만든다 (✓가 바로 바뀌게, 메뉴를 열어 둔 채 고르기 2026-12-21 사장님)
  const [ctx, setCtx] = useState<{ x: number; y: number; vw?: number; items: CtxItem[]; src?: { kind: "preview" | "row" | "scene"; key: string } } | null>(null);
  const [ctxSub, setCtxSub] = useState<number | null>(null);
  // 미리보기 잠금 — 켜면 미리보기에서 끌어 옮기기·크기·자르기가 안 된다 (OBS처럼, 2026-12-21 사장님)
  const lockRef = useRef<string[]>([]);
  lockRef.current = curScene.lock || [];
  const isLock = (k: string) => (curScene.lock || []).includes(k);
  const toggleLock = (k: string) => { const l = curScene.lock || []; const n = l.includes(k) ? l.filter((x) => x !== k) : [...l, k]; patchScene({ lock: n.length ? n : undefined }); };
  // [소스 추가] 목록 — 아래 [+ 소스 추가]와 미리보기 오른쪽 클릭이 같이 쓴다
  const SRC_ADD = [["scr", "screen", "모니터 캡쳐", "모니터 화면"], ["vid", "image", "동영상", "동영상 파일"], ["img", "image", "이미지", "사진 파일"], ["cam", "camera", "카메라", "웹캠 · 가상 카메라"], ["cue", "screen", "화면 추가", "큐시트 자료 · 카메라 · 모니터"],
    ["sub", "sub", "메인텍스트", "자막 띠 · 이름표"], ["head", "text", "제목 자막", "위쪽 제목 두 줄"], ["logo", "image", "로고", "내 로고"], ["txt", "text", "텍스트", "글자 한 줄"]] as const;
  type SrcAddK = (typeof SRC_ADD)[number][0];
  const srcHas = (k: SrcAddK) => { const g0 = camBox.gfx; return k === "cue" ? !(curScene.cueOff ?? true) : k === "scr" || k === "cam" ? srcOn(k) : k === "txt" ? g0?.txt !== undefined : k === "sub" || k === "head" || k === "logo" ? gfxShow && gOn(g0, k) : false; };
  const srcOffK = (k: SrcAddK) => (k === "sub" || k === "head" || k === "logo" || k === "txt") && !gfxShow;
  const srcAdd = (k: SrcAddK) => {
    if (k === "scr" || k === "cam") return srcOn(k) && phase === "setup" ? addLive(k) : addSource(k); // 이미 있으면 하나 더 (2026-12-21 사장님)
    if (k === "cue") { setSrcMenu(false); patchScene({ cueOff: false }); setSlotSel(null); setSrcCue(true); setSrcGfx(null); setSrcBg(false); return; }
    if (k === "vid" || k === "img") {
      const el = recFilePick.current;
      if (el) { el.accept = k === "vid" ? "video/*" : "image/*"; setTimeout(() => { el.accept = "image/*,video/*"; }, 1500); }
      // 모니터 자리를 바꾸지 않고 새 레이어로 더한다 (2026-12-21 사장님)
      setSrcMenu(false);
      recPickTo.current = "layer";
      setTimeout(() => recFilePick.current?.click(), 0);
      return;
    }
    setSrcMenu(false);
    if (k === "txt") { setGfx({ txt: "", off: { ...(camBoxRef.current.gfx?.off || {}), txt: false } }); setSrcGfx("txt"); setGSel("txt"); setSrcBg(false); setTimeout(() => gfxEdit("txt"), 0); return; }
    if (!gOn(camBoxRef.current.gfx, k)) gfxEye(k);
    setSrcGfx(k); setGSel(k); setSrcBg(false);
    if (k === "logo" && !hasNewsLogo()) pickLogo();
  };
  // 창(모니터·카메라) 하나를 새 자리로
  const putWin = (key: "scr" | "cam", it: NewsItem) => { const b0 = camBoxRef.current, its = itemsOf(b0); setCamBox({ ...b0, nw: { ...its, [key]: { ...winSty(its[key]), ...it, a: newsAsp(key) } } }); };
  // 창 하나의 모양·선만 바꾸기
  const patchWin = (key: "scr" | "cam", p: Partial<NewsItem>) => { const b0 = camBoxRef.current, its = itemsOf(b0); setCamBox({ ...b0, nw: { ...its, [key]: { ...its[key], ...p } } }); };
  /** 미리보기 오른쪽 클릭 — OBS처럼: 소스 추가 · 미리보기 잠금 · 보기 · (누른 것) 변환 · 필터 · 순서 · 이름 · 삭제 (2026-12-21 사장님) */
  const previewMenu = (key: string | null): CtxItem[] => {
    const out: CtxItem[] = [
      // [소스 추가]는 아래 [+ 소스 추가]로만 (오른쪽 클릭에선 뺌, 2026-12-21 사장님)
      { label: "레이아웃 보기", stay: true, check: viewOf("src") === "big", run: () => setView("src", viewOf("src") === "big" ? "list" : "big") },
    ];
    if (!key) return out;
    if ((key === "scr" || key === "cam") && newsW) {
      const a = newsAsp(key), it = itemsOf(camBoxRef.current)[key], w = newsWin(it, a).win;
      const fx = getCamFx();
      out.push("-", { label: "변환", sub: [
        // 변환 = 좌우·상하 반전 (2026-12-21 사장님). 틀은 그대로, 안의 화면만
        ...(key === "cam" ? [
          { label: "좌우 반전", check: Boolean(fx.mirror), run: () => setCamFx({ ...getCamFx(), mirror: !fx.mirror || undefined }) },
          { label: "상하 반전", check: Boolean(fx.flipV), run: () => setCamFx({ ...getCamFx(), flipV: !fx.flipV || undefined }) }] : [
          { label: "좌우 반전", check: Boolean(it.fh), run: () => patchWin(key, { fh: !it.fh || undefined }) },
          { label: "상하 반전", check: Boolean(it.fv), run: () => patchWin(key, { fv: !it.fv || undefined }) }]),
      ] });
    }
    // 섹션별로 — 변환 · 채우기 · 테두리 · 필터 를 한 묶음, 그 아래 이름·숨기기·순서·삭제 (2026-12-21 사장님)
    const SECT = ["채우기", "테두리 · 모양"];
    const rest = rowMenu(key);
    // 채우기 · 테두리를 변환 위로 (2026-12-21 사장님)
    const vi = out.findIndex((x) => x !== "-" && x.label === "변환");
    const sect = rest.filter((x) => x !== "-" && SECT.includes(x.label));
    if (vi >= 0) out.splice(vi, 0, ...sect); else out.push(...sect);
    if (key === "cam" && newsW) out.push({ label: "필터 (카메라 보정)", run: () => setFxOpen(true) });
    const tail = rest.filter((x) => x === "-" || !SECT.includes(x.label)).filter((x, i, l) => !(x === "-" && (i === 0 || l[i - 1] === "-")));
    out.push("-", ...tail);
    // [잠금] — [숨김] 바로 아래 (2026-12-21 사장님)
    const lk: CtxItem = { label: "잠금", stay: true, check: isLock(key), run: () => toggleLock(key) };
    const hi = out.findIndex((x) => x !== "-" && x.label === "숨김");
    if (hi >= 0) out.splice(hi + 1, 0, lk); else out.push(lk);
    return out;
  };
  const openCtx = (e: React.MouseEvent<HTMLElement>, items: CtxItem[], src?: { kind: "preview" | "row" | "scene"; key: string }) => {
    e.preventDefault();
    e.stopPropagation();
    if (phase !== "setup" || !items.length) return;
    const w = e.currentTarget.ownerDocument.defaultView || globalThis.window;
    const n = items.filter((x) => x !== "-").length, sep = items.length - n;
    setCtxSub(null);
    setCtx({ x: Math.min(e.clientX, w.innerWidth - 210), y: Math.max(4, Math.min(e.clientY, w.innerHeight - n * 32 - sep * 9 - 14)), vw: w.innerWidth, items, src });
  };
  // 창 테두리·모양 조절 창 — 고를 때마다 닫히지 않게 떠 있는 작은 창 (뉴스 배치 두 창 같이, 2026-12-21 사장님)
  const rowMenu = (key: string): CtxItem[] => {
    const l = rowKeys.current, i = l.indexOf(key);
    const put = (n: string[]) => setOrder(n);
    const swap = (d: number) => { if (i < 0 || i + d < 0 || i + d >= l.length) return; const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; put(n); };
    const order: CtxItem[] = ["-",
      { label: "위로", stay: true, run: () => swap(-1), off: i <= 0 }, { label: "아래로", stay: true, run: () => swap(1), off: i < 0 || i >= l.length - 1 },
      { label: "맨 위로", stay: true, run: () => put([key, ...l.filter((x) => x !== key)]), off: i <= 0 }, { label: "맨 아래로", stay: true, run: () => put([...l.filter((x) => x !== key), key]), off: i < 0 || i >= l.length - 1 }];
    if (key.startsWith("m:")) {
      const m = mOf(key);
      if (!m) return [];
      return [{ label: "숨김", check: Boolean(m.hide), stay: true, run: () => patchMedia(m.id, { hide: !m.hide || undefined }) }, ...order, "-", { label: "삭제", red: true, run: () => { patchMedia(m.id, null); setMSel(null); } }];
    }
    if (key.startsWith("slot:")) {
      const id = key.slice(5), sl = scnSlots.find((x) => x.id === id);
      if (!sl) return [];
      return [
        { label: "이름 바꾸기", run: () => setSlotRen(id) },
        { label: "복사 (빈 레이아웃으로)", run: () => { const R = slotRect(sl); addSlot([Math.min(1880, R[0] + 40), Math.min(1040, R[1] + 40), R[2], R[3]]); } },
        { label: "비우기", run: () => fillSlot(id, null), off: !sl.put },
        ...order, "-",
        { label: "삭제", red: true, run: () => { setSlots((a) => a.filter((x) => x.id !== id)); if (slotSel === id) setSlotSel(null); setMulti((m) => m.filter((x) => x !== key)); } },
      ];
    }
    if (key === "scr" || key === "cam") {
      const hid = key === "scr" ? curScene.hideScr : curScene.hideCam;
      return [
        { label: "이름 바꾸기", run: () => setSrcRen(key) },
        { label: "숨김", check: Boolean(hid), stay: true, run: () => eyeSource(key) },
        ...(newsG || oneK ? ["-" as const, { label: "채우기", sub: FILL_NAMES.map(([m, t]): CtxItem => {
          // 채우기 — 편집기와 같은 세 가지 (뉴스 배치 창)
          const cur = curScene.fit?.[key] || "cover";
          return { label: t, check: cur === m, run: () => {
            // 채우기를 고르면 틀은 그대로, 안의 화면 자리만 그렇게 놓는다 (빈 곳은 검정·흐림) — 그다음 Ctrl+끌기(옮기기)로 더 고칠 수 있게 (2026-12-21 사장님)
            const b0 = camBoxRef.current, its = itemsOf(b0), a = newsAsp(key), win = newsWin(its[key], a).win;
            setCamBox({ ...b0, nw: { ...its, [key]: { ...(m === "cover" ? coverItem(win, a) : containItem(win, a)), a, ...winSty(its[key]) } } });
            patchScene({ fit: { ...(curScene.fit || {}), [key]: m === "cover" ? undefined : m } });
          } };
        }).concat(["-", { label: "안쪽 가운데로", run: () => {
          const a = newsAsp(key), it = itemsOf(camBoxRef.current)[key], w = newsWin(it, a);
          putWin(key, panInWin(it, a, w.win, w.win[0] + (w.win[2] - w.full[2]) / 2 - w.full[0], w.win[1] + (w.win[3] - w.full[3]) / 2 - w.full[1]));
        } }]) }] : []),
        // 테두리 · 모양은 늘 (어느 배치든, 2026-12-21 사장님)
        { label: "테두리 · 모양", panel: () => borderBody(key) }, "-",
        { label: "복사 · 화면·카메라는 하나씩만", off: true },
        ...order, "-",
        { label: curScene.mode === "both" ? "삭제" : "삭제 · 소스는 하나는 있어야 해요", red: true, off: curScene.mode !== "both", run: () => patchScene(key === "scr" ? { mode: "camera", hideScr: undefined, hideCam: undefined } : { mode: "screen", hideScr: undefined, hideCam: undefined }) },
      ];
    }
    if (key === "cue") return [
      { label: "숨김", check: Boolean(curScene.cueHide), stay: true, run: () => patchScene({ cueHide: !curScene.cueHide || undefined }) },
      { label: "자리 처음대로 (화면 1 자리)", off: !curScene.cueR, run: () => patchScene({ cueR: undefined }) },
      { label: "복사 · 하나씩만 있어요", off: true },
      ...order, "-",
      { label: "삭제", red: true, run: () => { patchScene({ cueOff: true }); setSrcCue(false); } },
    ];
    if (key === "bg") return [{ label: "배경 열기", run: () => { setSlotSel(null); setSrcBg(true); setBgK("bg"); setSrcGfx(null); } }, { label: "숨김", check: Boolean(camBox.bgOff), stay: true, run: () => setCamBox({ ...camBoxRef.current, bgOff: !camBoxRef.current.bgOff || undefined }) }, { label: "자리 처음대로 (화면 전체)", off: !camBox.bgR, run: () => setCamBox({ ...camBoxRef.current, bgR: undefined }) }];
    if (key === "bg2") return [{ label: "배경 열기", run: () => { setSlotSel(null); setSrcBg(true); setBgK("bg2"); setSrcGfx(null); } }, { label: "숨김", check: Boolean(camBox.bg2Off), stay: true, run: () => setCamBox({ ...camBoxRef.current, bg2Off: !camBoxRef.current.bg2Off || undefined }) }, { label: "자리 처음대로 (창 아래 띠)", off: !camBox.bg2R, run: () => setCamBox({ ...camBoxRef.current, bg2R: undefined }) }];
    const g = key as GKey, on = gOn(camBox.gfx, g);
    return [
      { label: g === "logo" ? "로고 그림 바꾸기" : "글 고치기", run: () => (g === "logo" ? pickLogo() : gfxEdit(g)) },
      { label: "숨김", check: !on, stay: true, run: () => gfxEye(g) },
      { label: "복사 · 하나씩만 있어요", off: true },
      ...order, "-",
      g === "txt" ? { label: "삭제", red: true, run: () => { setGfx({ txt: undefined }); setSrcGfx(null); setGSel(null); } } : { label: "삭제 (녹화에서 빼기)", red: true, off: !on, run: () => gfxEye(g) },
    ];
  };
  const sceneMenu = (id: string): CtxItem[] => {
    const l = scn.list, i = l.findIndex((x) => x.id === id), s0 = l[i];
    if (!s0) return [];
    const to = (j: number) => setScn((o) => { const a = [...o.list], k = a.findIndex((x) => x.id === id); if (k < 0 || j < 0 || j >= a.length) return o; const [it] = a.splice(k, 1); a.splice(j, 0, it); return { ...o, list: a }; });
    return [
      { label: "이름 바꾸기", run: () => setSceneRen(id) },
      { label: "복사", run: () => { const n: RecScene = { ...s0, id: `s${Date.now().toString(36)}`, name: `${s0.name} 복사`.slice(0, 40) }; setScn((o) => { const a = [...o.list]; a.splice(a.findIndex((x) => x.id === id) + 1, 0, n); return { ...o, list: a }; }); } },
      "-",
      { label: "지금 설정 저장", run: () => saveScene(id) },
      { label: s0.saved ? "저장한 설정으로 초기화" : "저장한 설정으로 초기화 · 저장한 적 없음", off: !s0.saved, run: () => restoreScene(id) },
      { label: "초기세팅", run: () => factoryScene(id) },
      "-",
      { label: "위로", run: () => to(i - 1), off: i <= 0 }, { label: "아래로", run: () => to(i + 1), off: i >= l.length - 1 },
      { label: "맨 위로", run: () => to(0), off: i <= 0 }, { label: "맨 아래로", run: () => to(l.length - 1), off: i >= l.length - 1 },
      "-",
      { label: l.length > 1 ? "삭제" : "삭제 · 세팅은 하나는 있어야 해요", red: true, off: l.length <= 1, run: () => { if (id === curScene.id) { const rest = l.filter((x) => x.id !== id); pickScene(rest[Math.min(i, rest.length - 1)].id); } setScn((o) => ({ ...o, list: o.list.filter((x) => x.id !== id) })); } },
    ];
  };
  // 테두리 · 모양 — 오른쪽 클릭 메뉴 옆에 뜨는 조절판 (창마다, 눌러도 안 닫힘 · 2026-12-21 사장님)
  const borderBody = (bk: "scr" | "cam") => {
    const cb0 = camBoxRef.current, wi = itemsOf(cb0)[bk]; // 메뉴는 열 때 만든 것이라 늘 지금 값을 읽는다
    // 작은 원·좌우 반반 — 창이 따로 없어 전체 값(카메라 모양·선)으로 (2026-12-21 사장님 "테두리 모양은 항상")
    const glob = modeRef.current === "both" && cb0.layout !== "news" && cb0.ar !== "9:16";
    const set = (p: Partial<NewsItem>) => {
      if (!glob) return patchWin(bk, p);
      const q: Partial<CamBox> = {};
      if (p.lw !== undefined) q.line = p.lw;
      if (p.lc !== undefined) q.color = p.lc;
      if (p.r !== undefined) q.shape = p.r >= 540 ? "circle" : "square";
      setCamBox({ ...camBoxRef.current, ...q });
    };
    const nr = glob ? (cb0.shape === "circle" ? 540 : 0) : wi.r ?? 0, lw = glob ? cb0.line : wi.lw ?? 0, lc = glob ? cb0.color : wi.lc ?? "#ffffff";
    const shape = nr >= 540 ? "circle" : nr > 0 ? "round" : "square";
    const lab: React.CSSProperties = { fontSize: 13, color: C.sub, width: 52, flexShrink: 0 };
    const num: React.CSSProperties = { width: 52, height: 28, padding: "0 6px", borderRadius: 4, border: `1px solid ${C.line2}`, background: C.bg, color: C.text, fontSize: 13, fontFamily: FONT, textAlign: "right" };
    const chip = (on: boolean): React.CSSProperties => ({ flex: 1, height: 30, padding: "0 4px", borderRadius: 5, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? "rgba(59,130,246,0.18)" : "transparent", color: on ? C.text : C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
    return (
      <div style={{ width: 370, display: "flex", flexDirection: "column", gap: 10, padding: 10 }}>
        <div style={{ fontSize: 12.5, color: C.sub }}>{bk === "cam" ? "카메라" : "모니터"} 창</div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <span style={lab}>모양</span>
          <button type="button" style={chip(shape === "square")} onClick={() => set({ r: 0 })}>▢ 네모</button>
          <button type="button" style={chip(shape === "round")} onClick={() => set({ r: 28 })}>▢ 둥근</button>
          <button type="button" style={chip(shape === "circle")} onClick={() => {
            // 원 — 창을 가운데 기준 정사각형으로 잘라 동그란 원이 되게 (2026-12-21 사장님)
            const a = newsAsp(bk), w = newsWin(wi, a);
            const [fx, fy, fw, fh] = w.full, [x, y, ww, hh] = w.win, d = Math.min(ww, hh);
            const nx = x + (ww - d) / 2, ny = y + (hh - d) / 2;
            set({ r: 540, oc: wi.oc ?? wi.c, c: [(nx - fx) / fw, (ny - fy) / fh, (fx + fw - nx - d) / fw, (fy + fh - ny - d) / fh] });
          }}>◯ 원</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={lab}>모서리</span>
          <input type="range" min={0} max={200} value={Math.min(200, nr)} onChange={(e) => set({ r: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
          <input type="number" min={0} max={540} value={nr} onChange={(e) => set({ r: Math.max(0, Math.min(540, Number(e.target.value) || 0)) })} style={num} />
        </div>
        <div style={{ height: 1, background: C.line }} />
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={lab}>선 두께</span>
          <input type="range" min={0} max={30} value={lw} onChange={(e) => set({ lw: Number(e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: C.accent }} />
          <input type="number" min={0} max={30} value={lw} onChange={(e) => set({ lw: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })} style={num} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, opacity: lw ? 1 : 0.4, pointerEvents: lw ? "auto" : "none" }}>
          <span style={lab}>선 색</span>
          <ColorDots colors={CAM_COLORS} value={lc} onPick={(c) => set({ lc: c })} size={18} />
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(lc) ? lc : "#ffffff"} onChange={(e) => set({ lc: e.target.value })} title="다른 색 고르기" style={{ width: 28, height: 24, padding: 0, border: `1px solid ${C.line2}`, borderRadius: 4, background: "transparent", cursor: "pointer" }} />
        </div>
        <div style={{ fontSize: 11.5, color: C.dim, lineHeight: 1.5 }}>이 창에만 들어가요. 녹화에도 그대로 나와요.</div>
      </div>
    );
  };
  const HOVER = "rgba(255,255,255,0.10)"; // 메뉴 마우스 올림 — 글자가 묻히지 않게
  const ctxWin = ctx && (
    <div onPointerDown={() => setCtx(null)} onContextMenu={(e) => { e.preventDefault(); setCtx(null); }} style={{ position: "fixed", inset: 0, zIndex: 100001 }}>
      <div onPointerDown={(e) => e.stopPropagation()} style={{ position: "fixed", left: ctx.x, top: ctx.y, minWidth: 190, padding: 4, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.panel, boxShadow: "0 8px 24px rgba(0,0,0,.45)", fontFamily: FONT }}>
        {(ctx.src ? (ctx.src.kind === "preview" ? previewMenu(ctx.src.key || null) : ctx.src.kind === "row" ? rowMenu(ctx.src.key) : sceneMenu(ctx.src.key)) : ctx.items).map((it, i) => it === "-" ? <div key={i} style={{ height: 1, margin: "4px 6px", background: C.line }} /> : (
          <div key={i} style={{ position: "relative" }} onMouseEnter={() => setCtxSub(it.sub || it.panel ? i : null)}>
            <button type="button" disabled={it.off} onClick={() => { if (it.sub || it.panel) return setCtxSub(i); if (!it.stay) setCtx(null); it.run?.(); }}
              onMouseEnter={(e) => { if (!it.off) e.currentTarget.style.background = HOVER; }} onMouseLeave={(e) => { e.currentTarget.style.background = ctxSub === i && (it.sub || it.panel) ? HOVER : "transparent"; }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 6, height: 32, padding: "0 10px 0 8px", border: 0, borderRadius: 4, background: ctxSub === i && (it.sub || it.panel) ? HOVER : "transparent", color: it.off ? C.dim : it.red ? "#f87171" : C.text, fontSize: 13.5, fontFamily: FONT, cursor: it.off ? "default" : "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
              <span style={{ width: 14, flexShrink: 0, fontSize: 12 }}>{it.check ? "✓" : ""}</span><span style={{ flex: 1 }}>{it.label}</span>{it.sub || it.panel ? <span style={{ fontSize: 10, color: C.dim }}>▶</span> : it.hint ? <span style={{ fontSize: 11.5, color: C.dim }}>{it.hint}</span> : null}
            </button>
            {it.panel && ctxSub === i && (
              <div style={{ position: "absolute", left: ctx.x + 600 > (ctx.vw ?? 9999) ? undefined : "100%", right: ctx.x + 600 > (ctx.vw ?? 9999) ? "100%" : undefined, top: -4, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.panel, boxShadow: "0 8px 24px rgba(0,0,0,.45)" }}>
                {it.panel()}
              </div>
            )}
            {it.sub && ctxSub === i && (
              <div style={{ position: "absolute", left: ctx.x + 430 > (ctx.vw ?? 9999) ? undefined : "100%", right: ctx.x + 430 > (ctx.vw ?? 9999) ? "100%" : undefined, top: -4, minWidth: 200, padding: 4, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.panel, boxShadow: "0 8px 24px rgba(0,0,0,.45)" }}>
                {it.sub.map((sb, j) => sb === "-" ? <div key={j} style={{ height: 1, margin: "4px 6px", background: C.line }} /> : sb.head ? <div key={j} style={{ padding: "6px 10px 2px 28px", fontSize: 11.5, fontWeight: 700, color: C.dim }}>{sb.label}</div> : (
                  <button key={j} type="button" disabled={sb.off} onClick={() => { if (sb.close) { setCtx(null); setCtxSub(null); } sb.run?.(); }}
                    onMouseEnter={(e) => { if (!sb.off) e.currentTarget.style.background = HOVER; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 6, height: 32, padding: "0 10px 0 8px", border: 0, borderRadius: 4, background: "transparent", color: sb.off ? C.dim : sb.red ? "#f87171" : C.text, fontSize: 13.5, fontFamily: FONT, cursor: sb.off ? "default" : "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
                    <span style={{ width: 14, flexShrink: 0, fontSize: 12 }}>{sb.check ? "✓" : ""}</span>{sb.swatch && <span style={{ width: 14, height: 14, borderRadius: 3, background: sb.swatch, border: "1px solid rgba(255,255,255,0.35)", flexShrink: 0 }} />}<span style={{ flex: 1 }}>{sb.label}</span>{sb.hint && <span style={{ fontSize: 11.5, color: C.dim }}>{sb.hint}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
  const sceneNewWin = sceneNew !== null && (
    <div onPointerDown={(e) => { if (e.target === e.currentTarget) setSceneNew(null); }} style={{ position: "fixed", inset: 0, zIndex: 100000, background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: FONT }}>
      <form onSubmit={(e) => { e.preventDefault(); makeScene(sceneNew); }} style={{ width: "100%", maxWidth: 560, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.card, boxShadow: "0 20px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
        {/* OBS 장면 추가 창처럼 — 제목 줄 + 닫기, 안내 한 줄, 넓은 입력칸, 가운데 [확인] [취소] */}
        <div style={{ display: "flex", alignItems: "center", height: 36, padding: "0 6px 0 14px", borderBottom: `1px solid ${C.line}`, background: C.bg }}>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: C.text }}>세팅 추가</span>
          <button type="button" title="닫기" onClick={() => setSceneNew(null)} style={{ width: 30, height: 28, border: 0, borderRadius: 4, background: "transparent", color: C.text, fontSize: 18, lineHeight: 1, fontFamily: FONT, cursor: "pointer" }}>×</button>
        </div>
        <div style={{ padding: "16px 14px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 14.5, color: C.text }}>세팅 이름을 입력하세요</div>
          <input autoFocus value={sceneNew} maxLength={40} onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setSceneNew(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setSceneNew(null); }}
            style={{ ...input, height: 36, fontSize: 15, border: `1px solid ${C.accent}` }} />
          <div style={{ fontSize: 14.5, color: C.text, marginTop: 4 }}>화면 비율</div>
          <div style={{ display: "flex", gap: 8 }}>
            {([["16:9", "16:9", "유튜브", 32, 18], ["9:16", "9:16", "릴스 · 쇼츠", 14, 25]] as const).map(([v, t, d, w, h]) => {
              const on = sceneNewAr === v;
              return (
                <button key={v} type="button" onClick={() => setSceneNewAr(v)} style={{ flex: 1, display: "flex", alignItems: "center", gap: 12, height: 56, padding: "0 14px", borderRadius: 6, border: `2px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: C.text, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
                  <span style={{ width: 34, display: "flex", justifyContent: "center" }}><span style={{ width: w, height: h, borderRadius: 2, border: `2px solid ${on ? C.accent : C.sub}` }} /></span>
                  <span style={{ display: "flex", flexDirection: "column" }}><b style={{ fontSize: 15 }}>{t}</b><span style={{ fontSize: 12.5, color: C.sub }}>{d}</span></span>
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 6 }}>
            <button type="submit" disabled={!sceneNew.trim()} style={{ minWidth: 64, height: 34, padding: "0 16px", borderRadius: 5, border: 0, background: C.line2, color: C.text, fontSize: 14.5, fontWeight: 600, fontFamily: FONT, cursor: sceneNew.trim() ? "pointer" : "default", opacity: sceneNew.trim() ? 1 : 0.5 }}>확인</button>
            <button type="button" onClick={() => setSceneNew(null)} style={{ minWidth: 64, height: 34, padding: "0 16px", borderRadius: 5, border: 0, background: C.line2, color: C.text, fontSize: 14.5, fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}>취소</button>
          </div>
        </div>
      </form>
    </div>
  );
  // 큐시트 적용한 창 — 그 창 자리·모양 그대로 사진이 들어간다
  const cueTR = cueTo ? regionsNow(true).find((x) => x.k === cueTo)?.rect : undefined;
  const cueRR = cueTo && cueTR ? (newsIts?.[cueTo]?.r ?? (cueTo === "cam" && mode === "both" && !split && camBox.shape === "circle" ? cueTR[2] / 2 : 0)) : 0;
  cueDrawRef.current = { on: cueOnNow, rect: cueRect(), to: cueTR ? cueTo : undefined, tr: cueTR, rr: cueRR }; // 녹화 캔버스가 쓰는 큐시트 자료 자리 (모든 값이 정해진 뒤에)
  const dialog = (
    <Modal title="영상 녹화하기" onClose={phase === "rec" ? undefined : () => { stopAll(); onCancel(); }} width={1180} controls resizable="record"
      win={bigWin ? { drag: winDrag, max: () => void b.record.console?.("max").then((v) => setBigMax(Boolean(v))), big: bigMax } : undefined}
      // 준비할 때도 창 밖으로 (2026-12-24 사장님) — 따로 뜬 창을 윈도우에서 닫으면 다시 앱 안으로
      onPopOut={phase === "setup" && b.record.console ? () => { if (!openBig()) setErr("창을 따로 띄우지 못했어요. 앱을 다시 켜 주세요."); } : undefined}
      // 녹화 중 [작게] = [작게 하기] — 작은 창(카톡 크기)으로
      onMinimize={phase === "rec" && b.record.minimize ? goMini : undefined}
      minNote={phase === "rec" ? <span style={{ fontSize: 14, color: C.danger, fontWeight: 700 }}>● 녹화 중 {fmtTime(sec, false)}</span> : null}
      footer={phase === "rec" ? <>{b.record.minimize && <Btn onClick={goMini} title="작은 녹화 창으로 (녹화에 안 찍혀요)">작게 하기</Btn>}<Btn primary danger onClick={stop} style={{ background: C.danger, borderColor: C.danger, color: "#fff" }}><Icon name="pause" size={16} />녹화 끝내기 ({fmtTime(sec, false)})</Btn></> : phase === "count" ? null : <>
        {!vert916 && (
          <div style={{ display: "flex", border: `1px solid ${C.line2}`, borderRadius: 6, overflow: "hidden", marginRight: 4 }}>
            {([["layer", "레이어 녹화", "화면·카메라·자막을 따로 찍어요 — 편집 화면에서 레이어로 나뉘어 하나씩 고칠 수 있어요"], ["plain", "일반 녹화", "미리보기에 보이는 그대로 영상 한 개로 찍어요"]] as const).map(([k, t, tip]) => (
              <button key={k} type="button" onClick={() => setRecKind(k)} title={tip}
                style={{ height: 36, padding: "0 14px", border: 0, background: recKind === k ? C.accent : "transparent", color: recKind === k ? "#fff" : C.sub, fontSize: 14, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
            ))}
          </div>
        )}
        <Btn primary onClick={start}><Icon name="record" size={16} />녹화 시작</Btn></>}>
      {/* 2026-12-19 사장님 "인터페이스가 너무 번잡해, OBS처럼 깔끔하게 · 기능은 그대로" —
          위: 큰 미리보기(왼쪽) + 세로 프롬프터(오른쪽, 경계를 끌어 넓이 바꿈) / 아래: 칸 나눈 판 4개 */}
      {/* 2026-12-20 사장님: 한 화면에 다 보이게 — 왼쪽(미리보기 + 세팅·소스 선택·레이아웃)은 창 높이에 맞추고 칸마다 따로 스크롤, 오른쪽(큐시트·프롬프터·소리·판서·저장)은 따로 스크롤 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 16px", height: "100%", minHeight: 620, boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "stretch", flex: 1, minHeight: 0, position: "relative" }}>
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        {/* 스위처는 미리보기 옆에만 — 아래 세팅 칸으로 넘어오지 않게 (2026-12-24 사장님 "넘어오면 안됨") */}
        <div style={{ display: "flex", flex: 1, minHeight: 240, gap: 8, overflow: "hidden" }}>
        {/* 스위처 — 세팅 작은 화면을 세로로, 누르거나 숫자 키로 바꾼다 · 지금 나가는 세팅은 빨간 테두리 · 아래에 전환 방식 (2026-12-24 사장님 "스위쳐같이") */}
        {swShow && (
          <div onPointerDown={(e) => e.stopPropagation()} style={{ width: 256, flexShrink: 0, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, alignContent: "start" }}>
              {scn.list.map((sc, i) => {
                const on = sc.id === scn.cur;
                const ml = sceneEff(sc) === "screen" ? "모니터" : sceneEff(sc) === "camera" ? "카메라" : "모니터 + 카메라";
                return (
                  <button key={sc.id} type="button" onClick={() => { if (!on) pickScene(sc.id); }} title={`${i + 1}번 ${sc.name} — 누르거나 숫자 ${i + 1} 키로 바꿔요`}
                    onMouseEnter={(e) => { if (!on) e.currentTarget.style.borderColor = "#e5e7eb"; }} onMouseLeave={(e) => { if (!on) e.currentTarget.style.borderColor = "#3a3b42"; }}
                    style={{ position: "relative", flexShrink: 0, padding: 0, border: `2px solid ${on ? "#ef4444" : "#3a3b42"}`, borderRadius: 5, background: "#000", cursor: "pointer", overflow: "hidden", display: "block", width: "100%" }}>
                    <canvas ref={(el) => {
                      thumbCvs.current[sc.id] = el;
                      if (el && phase !== "rec") drawOutline(el, sc, ml); // 녹화 전 — 화면 모양 윤곽 (녹화가 시작되면 실제 화면)
                    }} width={320} height={180} style={{ display: "block", width: "100%", aspectRatio: "16 / 9" }} />
                    <span style={{ position: "absolute", left: 3, top: 3, minWidth: 18, height: 18, padding: "0 4px", boxSizing: "border-box", borderRadius: 3, background: on ? "#ef4444" : "rgba(0,0,0,.7)", color: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                    <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "1px 5px", background: "rgba(0,0,0,.68)", color: "#fff", fontSize: 11.5, fontWeight: 700, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sc.name}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: 5, padding: 6, borderRadius: 6, background: "rgba(10,10,12,.85)", border: "1px solid #2e2f35" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
                {SW_KINDS.map(([k, t]) => (
                  <button key={k} type="button" onClick={() => setSwTr({ k })} title={`세팅을 바꿀 때 ${t}`}
                    style={{ height: 28, padding: 0, border: 0, borderRadius: 4, background: swTr.k === k ? C.accent : "#26272d", color: "#fff", fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
                ))}
              </div>
              {swTr.k !== "cut" && (
                <div style={{ display: "flex", gap: 5 }}>
                  {SW_DURS.map((d) => (
                    <button key={d} type="button" onClick={() => setSwTr({ d })} title={`${d}초 동안`}
                      style={{ flex: 1, height: 28, padding: 0, border: 0, borderRadius: 4, background: swTr.d === d ? "#3f3f46" : "transparent", color: swTr.d === d ? "#fff" : "#a1a1aa", fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{d}초</button>
                  ))}
                </div>
              )}
              {swTr.k === "push" && (
                <div style={{ display: "flex", gap: 5 }}>
                  {([["l", "←"], ["r", "→"], ["u", "↑"], ["d", "↓"]] as const).map(([d, t]) => (
                    <button key={d} type="button" onClick={() => setSwTr({ dir: d })} title={`화면이 ${d === "l" ? "왼쪽" : d === "r" ? "오른쪽" : d === "u" ? "위" : "아래"}으로 밀려나요`}
                      style={{ flex: 1, height: 28, padding: 0, border: 0, borderRadius: 4, background: swTr.dir === d ? "#3f3f46" : "transparent", color: swTr.dir === d ? "#fff" : "#a1a1aa", fontSize: 15, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{t}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={pvBox} style={{ position: "relative", background: "#1c1d22", borderRadius: 6, flex: 1, minWidth: 0, minHeight: 240, overflow: "hidden", containerType: "size", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* 쇼츠·릴스 세로 — 녹화와 같은 그림을 세로로 미리 보기 */}
          {vert916 && phase === "setup" && live && <canvas ref={vertCv} width={V_W} height={V_H} style={{ height: 520, aspectRatio: "9 / 16", display: "block" }} />}
          {/* 화면 + 카메라는 녹화 캔버스(1920×1080)와 같은 비율 — 카메라 원을 같은 자리·크기로 겹쳐 끌 수 있게 */}
          {/* 화면 밖 — OBS처럼 16:9 밖으로 나간 창도 틀·손잡이를 회색 여백 위에 그리고, 나간 부분은 빗금 (내용은 안 보임, 2026-12-21 사장님) */}
          {phase === "setup" && !vert916 && live && newsW && (
            <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: "min(100%, calc(100cqh * 16 / 9))", aspectRatio: "16 / 9", zIndex: 30, pointerEvents: "none" }}>
              {(["scr", "cam"] as const).filter((key) => (oneK ? key === oneK : key !== "cam" || camLive) && !hidK(key)).map((key) => {
                const w = newsW[key].win, sel = newsSel === key;
                const out = holes(w, [0, 0, 1920, 1080]);
                if (!out.length) return null;
                const H = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const;
                const cur = (hx: number, hy: number) => (hx && hy ? (hx === hy ? "nwse-resize" : "nesw-resize") : hx ? "ew-resize" : "ns-resize");
                const col = cropOn ? "#f59e0b" : C.accent;
                return (
                  <div key={key}>
                    {out.map((rc, i) => <div key={i} onPointerDown={(e) => dragNews(e, key, 0, 0)} style={{ position: "absolute", ...rectPct(rc), background: HATCH, opacity: 0.85, pointerEvents: "auto", cursor: "move", touchAction: "none" }} />)}
                    <div style={{ position: "absolute", ...rectPct(w), borderRadius: wRcss(newsIts?.[key]), outline: sel ? `2px solid ${col}` : "1px dashed rgba(255,255,255,0.5)", outlineOffset: -1 }}>
                      {sel && H.map(([hx, hy]) => (
                        <div key={`${hx}${hy}`} onPointerDown={(e) => dragNews(e, key, hx, hy)} title={cropOn ? "끌어서 자르기" : "끌어서 크기 (Alt: 자르기 · Shift: 한쪽만)"}
                          style={{ position: "absolute", left: `${(hx + 1) * 50}%`, top: `${(hy + 1) * 50}%`, width: 12, height: 12, transform: "translate(-50%, -50%)", borderRadius: 2, background: "#fff", border: `2px solid ${col}`, boxSizing: "border-box", cursor: cur(hx, hy), touchAction: "none", pointerEvents: "auto" }} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div ref={stage} onContextMenu={(e) => {
            // 화면 보기에서도 오른쪽 누르기 — 누른 자리의 레이어(가장 작은 것) 메뉴 (2026-12-20 사장님)
            if (phase !== "setup" || vert916) return;
            const b = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - b.left) / b.width) * 1920, py = ((e.clientY - b.top) / b.height) * 1080;
            const hit = regionsNow().filter((r) => px >= r.rect[0] && px <= r.rect[0] + r.rect[2] && py >= r.rect[1] && py <= r.rect[1] + r.rect[3]).sort((p, q) => Number(p.k === "bg" || p.k === "bg2") - Number(q.k === "bg" || q.k === "bg2") || p.rect[2] * p.rect[3] - q.rect[2] * q.rect[3])[0]; // 배경은 맨 아래 — 다른 레이어가 없을 때만 (2026-12-21)
            if (!hit) { openCtx(e, previewMenu(null), { kind: "preview", key: "" }); return; }
            const own = scnSlots.find((x) => x.put === hit.k);
            const rk = own ? `slot:${own.id}` : hit.k;
            if (rk.startsWith("slot:")) { setSlotSel(rk.slice(5)); setSrcGfx(null); setSrcBg(false); }
            else if (rk === "scr" || rk === "cam") { setSlotSel(null); setSrcSel(rk); setSrcGfx(null); setSrcBg(false); }
            else if (rk === "bg" || rk === "bg2") { setSlotSel(null); setSrcGfx(null); setGSel(null); setSrcBg(true); setBgK(rk); }
            else { setSlotSel(null); setSrcGfx(rk as GKey); setGSel(rk as GKey); setSrcBg(false); }
            openCtx(e, previewMenu(rk), { kind: "preview", key: rk });
          }} onPointerDownCapture={(e) => {
            // 미리보기를 누르면 대본 칸·고르기 칸의 글자 커서를 뺀다 — Ctrl+Z 가 그 칸이 아니라 화면 배치 되돌리기로 가게 (2026-12-18)
            const ae = (e.currentTarget as HTMLElement).ownerDocument.activeElement as HTMLElement | null;
            if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ae.blur();
            // 겹친 레이어 — 고른 레이어 위를 누르면 그것을 옮기고(가려 있어도), 아니면 누른 자리의 맨 위 레이어 (OBS처럼, 2026-12-21 사장님)
            if (e.button !== 0 || phase !== "setup" || vert916 || drawOn || viewOf("src") === "big") return;
            const tg = e.target as HTMLElement;
            if (tg.closest("button,input,textarea,select,[contenteditable]") || /resize/.test(getComputedStyle(tg).cursor)) return; // 손잡이·단추는 그대로
            const sb = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - sb.left) / sb.width) * 1920, py = ((e.clientY - sb.top) / sb.height) * 1080;
            const isG = (k: string) => (GFX_KEYS as string[]).includes(k);
            const okK = (k: string) => isG(k) || k.startsWith("m:") || k === "bg" || k === "bg2" || ((k === "scr" || k === "cam") && Boolean(newsW));
            const under = regionsNow(true).filter((r) => okK(r.k) && !isLock(r.k) && px >= r.rect[0] && px <= r.rect[0] + r.rect[2] && py >= r.rect[1] && py <= r.rect[1] + r.rect[3]);
            if (!under.length) return;
            const selK = mSel || (bgSel ? bgK : null) || (srcGfx || gSel) || newsSel || (!slotSel && !srcCue ? sel : null);
            const zz = (k: string) => (k === "bg2" ? -1 : k === "bg" ? -2 : k === "name" ? 100.5 + zOf("sub") : isG(k) ? 100 + zOf(k) : zOf(k)); // 자막·로고는 늘 창 위에 보인다
            const hit = [...under].sort((p, q) => zz(q.k) - zz(p.k))[0]; void selK; // 겹친 곳은 늘 맨 위 레이어 (2026-12-21 사장님) — 가려진 레이어는 목록에서 고르고 손잡이로
            if (isG(hit.k)) { const pk = partAt(camBoxRef.current.gfx, hit.k as GKey, py); if (pk) setTxtPart(pk); dragGfx(e, hit.k as GKey); }
            else dragNews(e, hit.k, 0, 0);
          }} style={{ position: "relative", width: !vert916 ? "min(100%, calc(100cqh * 16 / 9))" : "100%", maxHeight: !vert916 ? undefined : "100cqh", aspectRatio: !vert916 ? "16 / 9" : undefined, containerType: "inline-size", display: phase !== "setup" || live ? "block" : "none", ...(vert916 && phase === "setup" ? { position: "absolute", left: -10000, top: 0, width: 640, opacity: 0, pointerEvents: "none" } : {}), background: "#000", /* OBS처럼 16:9 화면 안은 검정, 바깥은 회색 (2026-12-21) */ borderRadius: news ? 6 : undefined, overflow: news || !vert916 ? "hidden" : undefined }}>
            {/* 위 배경·아래 배경 — 레이어: 눌러 고르고 끌어서 옮기기 (2026-12-21 사장님) */}
            {news && newsW && phase === "setup" && !camBox.bgOff && bgDiv("bg", bgRect(camBox, newsBandTop(newsW.scr.win, newsW.cam.win)), camBox.bgR, backdropUrl(camBox.bd, camBox.bdColor), 0)}
            {news && newsW && phase === "setup" && camBox.bd2 && !camBox.bg2Off && bgDiv("bg2", bg2Rect(camBox, newsBandTop(newsW.scr.win, newsW.cam.win)), camBox.bg2R, backdropUrl(camBox.bd2, camBox.bd2Color), camBox.bgOff ? 0 : camBox.bgFade ?? 0)}
            {/* 사진·동영상 레이어 — 모니터·카메라 위에 더한 것 (Ctrl·Shift·Alt 창과 같게, 2026-12-21 사장님) */}
            {(curScene.media || []).map((m) => {
              const f0 = recFiles.find((x) => x.id === m.fid);
              if ((!f0 && !liveM(m)) || m.hide) return null;
              void mVer;
              const key = `m:${m.id}`, W = newsWin(m.it, m.it.a ?? 16 / 9), w = W.win, F = W.full;
              const pc = (v: number, d: number) => `${((v / d) * 100).toFixed(3)}%`;
              const st: React.CSSProperties = { position: "absolute", left: pc(F[0] - w[0], w[2]), top: pc(F[1] - w[1], w[3]), width: pc(F[2], w[2]), height: pc(F[3], w[3]), maxWidth: "none", maxHeight: "none", objectFit: "fill", pointerEvents: "none" };
              const reg = (el: HTMLImageElement | HTMLVideoElement | null) => { if (el) mEls.current[m.id] = el; else delete mEls.current[m.id]; };
              return (
                <div key={key} onPointerDown={(e) => { if (e.button === 0) dragNews(e, key, 0, 0); }} style={{ position: "absolute", zIndex: zOf(key), ...rectPct(w), overflow: "hidden", cursor: isLock(key) ? "default" : "move", touchAction: "none", display: phase === "setup" ? "block" : "none" }}>
                  {liveM(m) ? (
                    <video ref={(el) => { reg(el); const st0 = mStreams.current[m.id]?.st; if (el && st0 && el.srcObject !== st0) { el.srcObject = st0; el.play().catch(() => {}); } }} autoPlay muted playsInline style={{ ...st, background: "#000" }}
                      onLoadedMetadata={(e) => { const v = e.currentTarget, ra = v.videoWidth / Math.max(1, v.videoHeight); if (ra > 0.1 && Math.abs(ra - (m.it.a ?? 16 / 9)) > 0.01) patchMedia(m.id, { it: { ...m.it, a: ra } }); }} />
                  ) : f0!.kind === "image" ? <img ref={reg} src={f0!.url} alt="" draggable={false} style={st} /> : <video ref={reg} src={f0!.url} autoPlay loop muted playsInline style={st} />}
                </div>
              );
            })}
            <video ref={bindPreview} playsInline style={{ width: "100%", height: mode === "both" ? "100%" : undefined, maxHeight: 520, objectFit: "contain", display: phase === "setup" ? "none" : "block" }} />
            {newsW && curScene.fit?.[lvK] === "blur" && phase === "setup" && !hidK(lvK) && (
              <div style={{ position: "absolute", zIndex: zOf(lvK), ...rectPct(newsW[lvK].win), overflow: "hidden", borderRadius: wRcss(newsIts?.[lvK]) }}>
                <video ref={scrBlurV} playsInline muted style={{ width: "100%", height: "100%", maxWidth: "none", maxHeight: "none", objectFit: "cover", filter: "blur(14px) brightness(0.8)", transform: "scale(1.1)" }} />
              </div>
            )}
            {/* 창 바탕 — 검정, 창 모양대로 (안의 화면이 못 덮은 곳, 녹화와 같게) */}
            {newsW && curScene.fit?.[lvK] !== "blur" && phase === "setup" && !hidK(lvK) && <div style={{ position: "absolute", zIndex: zOf(lvK), ...rectPct(newsW[lvK].win), background: "#000", borderRadius: wRcss(newsIts?.[lvK]), pointerEvents: "none" }} />}
            <video ref={liveVid} playsInline muted style={newsW ? { position: "absolute", zIndex: zOf(lvK), ...rectPct(newsW[lvK].full), maxWidth: "none", maxHeight: "none", objectFit: "fill", clipPath: cropCss(lvK === "scr" ? flipC(newsIts![lvK]) : newsIts![lvK]), transform: lvK === "scr" ? flipT(newsIts![lvK]) : undefined, display: phase === "setup" && !hidK(lvK) ? "block" : "none" } : split ? (() => {
              const lv = liveVid.current;
              const [bx, by, bw, bh] = panRect(split.scr, lv?.videoWidth || 1920, lv?.videoHeight || 1080, camBox);
              const [X, Y, W, H] = split.scr;
              const pc = (v: number, d: number) => `${Math.max(0, (v / d) * 100).toFixed(3)}%`;
              // maxWidth·maxHeight 풀기 — 사이트 기본 규칙(video 최대 넓이 100%)이 확대한 화면을 칸 넓이로 잘라 비율이 틀어지고 왼쪽으로 쏠렸다 (2026-12-18)
              return { position: "absolute", zIndex: zOf("scr"), ...rectPct([bx, by, bw, bh]), maxWidth: "none", maxHeight: "none", objectFit: "fill", clipPath: `inset(${pc(Y - by, bh)} ${pc(bx + bw - X - W, bw)} ${pc(by + bh - Y - H, bh)} ${pc(X - bx, bw)}${news ? ` round ${newsR}` : ""})`, display: phase === "setup" ? "block" : "none" } as React.CSSProperties;
            })() : mode !== "both" && !vert916 ? { position: "absolute", inset: 0, zIndex: zOf(mode === "camera" ? "cam" : "scr"), width: "100%", height: "100%", maxWidth: "none", maxHeight: "none", objectFit: "contain", background: "#000", display: phase === "setup" ? "block" : "none" } : { position: "relative", zIndex: zOf(mode === "camera" ? "cam" : "scr"), width: "100%", height: mode === "both" ? "100%" : undefined, maxHeight: 520, objectFit: "contain", display: phase === "setup" ? "block" : "none", ...(mode === "both" && camBox.sz > 1 ? { transform: `scale(${camBox.sz})`, transformOrigin: `${camBox.sx * 100}% ${camBox.sy * 100}%` } : {}) }} />
            {/* [레이아웃 보기] — 위 미리보기를 검은 판 + 상자로. 끌면 옮기고 오른쪽 아래 점을 끌면 크기 (2026-12-20 사장님, 녹화엔 안 찍힘) */}
            {phase === "setup" && !vert916 && (!drawOn || viewOf("src") === "big") && (() => {
              const real = viewOf("src") !== "big";
              const rs = regionsNow();
              const isOn = (k: string) => { if (k.startsWith("m:")) return mSel === k; if (mSel) return false; if (k === "bg" || k === "bg2") return bgSel && bgK === k; const own0 = scnSlots.find((x) => x.put === k); if (multi.includes(own0 ? `slot:${own0.id}` : k)) return true; const own = scnSlots.find((x) => x.put === k); if (k === "cue") return srcCue; if (srcCue) return false; if (k.startsWith("slot:")) return slotSel === k.slice(5); if (slotSel) return own?.id === slotSel; return k === "scr" || k === "cam" ? !bgSel && !srcGfx && sel === k : srcGfx === k; };
              const cur = lyDrag ? rs.find((r) => r.k === lyDrag.k) : rs.find((r) => isOn(r.k));
              const cr = lyDrag ? lyDrag.rect : cur?.rect;
              // 포토샵 가이드 — 하늘색 가는 선이 판 끝까지. 가운데 십자는 늘 옅게, 고른 상자 네 변은 옅게, 붙는 선은 진하게
              const line = (v: number, vert: boolean, a: number, dash: boolean, key: string) => (
                <div key={key} style={{ position: "absolute", pointerEvents: "none", zIndex: 3, ...(vert ? { left: `${(v / 19.2).toFixed(3)}%`, top: 0, bottom: 0, width: 0, borderLeft: `1px ${dash ? "dashed" : "solid"} rgba(0,229,255,${a})` } : { top: `${(v / 10.8).toFixed(3)}%`, left: 0, right: 0, height: 0, borderTop: `1px ${dash ? "dashed" : "solid"} rgba(0,229,255,${a})` }) }} />
              );
              // 포토샵처럼 손잡이 8개 — 네 모서리 + 네 변 가운데, 어디를 끌어도 크기
              const grips = (k: string, rect: Rect) => ([[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as [number, number][]).map(([hx, hy]) => {
                const corner = hx !== 0 && hy !== 0, z = corner ? 12 : 10;
                return (
                  <span key={`${hx}${hy}`} onPointerDown={dragLy(k, rect, [hx, hy])} title="끌어서 크기 (Alt: 안내선에 안 붙게)"
                    style={{ position: "absolute", width: z, height: z, left: `calc(${(hx + 1) * 50}% - ${z / 2}px)`, top: `calc(${(hy + 1) * 50}% - ${z / 2}px)`, background: corner ? "#ef4444" : "#fff", border: "1px solid #ef4444", boxSizing: "border-box", pointerEvents: "auto", touchAction: "none", zIndex: 2,
                      cursor: corner ? (hx === hy ? "nwse-resize" : "nesw-resize") : hx ? "ew-resize" : "ns-resize" }} />
                );
              });
              const gl: React.ReactNode[] = [];
              // 16:9 영상 안내선 — 움직이지 않는 고정 선 (2026-12-21 사장님): 가운데 십자 · 3등분 · 안전 영역(가장자리 5%)
              if (!real || lyDrag || snapLn) {
                gl.push(line(960, true, 0.4, true, "cv"), line(540, false, 0.4, true, "ch"));
                gl.push(line(640, true, 0.18, false, "t1"), line(1280, true, 0.18, false, "t2"), line(360, false, 0.18, false, "t3"), line(720, false, 0.18, false, "t4"));
                gl.push(<div key="safe" style={{ position: "absolute", pointerEvents: "none", zIndex: 3, left: "5%", top: "5%", right: "5%", bottom: "5%", border: "1px dashed rgba(0,229,255,0.35)" }} />);
              }
              if (snapLn) { snapLn.gx.forEach((v, i) => gl.push(line(v, true, 1, false, "sx" + i))); snapLn.gy.forEach((v, i) => gl.push(line(v, false, 1, false, "sy" + i))); }
              if (lyDrag) { lyDrag.gx.forEach((v, i) => gl.push(line(v, true, 1, false, "gx" + i))); lyDrag.gy.forEach((v, i) => gl.push(line(v, false, 1, false, "gy" + i))); }
              return (
              <div data-ly="1" style={{ position: "absolute", inset: 0, zIndex: real ? 19 : 29, background: real ? "transparent" : "#000", overflow: "hidden", pointerEvents: real ? "none" : "auto" }}>
                {gl}
                {!real && hatch.map(([, rc], i) => <div key={`lh-${i}`} style={{ position: "absolute", ...rectPct(rc), zIndex: 1, pointerEvents: "none", background: HATCH }} />)}
                {rs.map((r) => {
                  const rc = lyDrag?.k === r.k ? lyDrag.rect : lyDrag?.others?.[r.k] || r.rect;
                  const on = isOn(r.k);
                  const empty = r.k.startsWith("slot:");
                  const fill = empty ? "rgba(239,68,68,0.10)" : r.k === "scr" ? "rgba(156,163,175,0.30)" : r.k === "cam" ? "rgba(59,130,246,0.32)" : "rgba(239,68,68,0.25)";
                  // 화면 보기: 실제 그림은 그대로 두고 테두리·크기 점만 (옮기기·두 번 눌러 고치기는 원래 미리보기 그대로)
                  if (real) return (
                    <div key={r.k} style={{ position: "absolute", ...rectPct(rc), border: on || lyDrag?.k === r.k ? "2px solid #ef4444" : "1px dashed rgba(255,255,255,0.55)", boxSizing: "border-box", pointerEvents: "none", zIndex: 4 }}>
                      {(on || lyDrag?.k === r.k) ? grips(r.k, r.rect) : <span onPointerDown={dragLy(r.k, r.rect, "size")} title={`${r.name} — 끌어서 크기`} style={{ position: "absolute", right: -2, bottom: -2, width: 12, height: 12, background: "#ef4444", cursor: "nwse-resize", pointerEvents: "auto", touchAction: "none" }} />}
                    </div>
                  );
                  return (
                    <div key={r.k} onPointerDown={dragLy(r.k, r.rect, "move")} onContextMenu={(e) => { const own = scnSlots.find((x) => x.put === r.k); { const kk = own ? `slot:${own.id}` : r.k; openCtx(e, previewMenu(kk), { kind: "preview", key: kk }); } }} title="끌어서 옮기기 · 오른쪽 아래 점을 끌면 크기 · Alt 누르면 안 붙음"
                      style={{ position: "absolute", ...rectPct(rc), background: fill, border: `2px ${empty ? "dashed" : "solid"} ${on || empty ? "#ef4444" : "rgba(255,255,255,0.55)"}`, boxSizing: "border-box", cursor: "move", touchAction: "none", zIndex: 2 }}>
                      <span style={{ position: "absolute", left: 0, top: 0, maxWidth: "100%", padding: "2px 8px", fontSize: 13, fontWeight: 800, color: "#fff", background: on ? "#ef4444" : "rgba(0,0,0,0.6)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</span>
                      {(on || lyDrag?.k === r.k) ? grips(r.k, r.rect) : <span onPointerDown={dragLy(r.k, r.rect, "size")} title="끌어서 크기" style={{ position: "absolute", right: -1, bottom: -1, width: 12, height: 12, background: "#ef4444", cursor: "nwse-resize" }} />}
                    </div>
                  );
                })}
                {!real && <div style={{ position: "absolute", right: 8, bottom: 6, fontSize: 11.5, color: "rgba(255,255,255,0.55)", pointerEvents: "none" }}>레이아웃 보기 · 녹화엔 실제 화면이 들어가요</div>}
              </div>
              );
            })()}
            {/* 영역 그리기 — 빨간 네모를 그리면 넣을 것 고르기 (미리보기에만, 녹화엔 안 찍힘) */}
            {drawOn && phase === "setup" && !vert916 && (
              <div onPointerDown={startDraw} style={{ position: "absolute", inset: 0, zIndex: 30, cursor: "crosshair", touchAction: "none", background: "rgba(0,0,0,0.18)" }}>
                {regionsNow().map((r) => (
                  <div key={r.k} style={{ position: "absolute", ...rectPct(r.rect), border: "2px solid rgba(239,68,68,0.85)", boxSizing: "border-box", pointerEvents: "none" }}>
                    <span style={{ position: "absolute", left: 0, top: 0, padding: "1px 6px", background: "#ef4444", color: "#fff", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{r.name}</span>
                  </div>
                ))}
                {(drawRect || drawMenu) && <div style={{ position: "absolute", ...rectPct((drawRect || drawMenu)!), border: "2px dashed #ef4444", background: "rgba(239,68,68,0.18)", boxSizing: "border-box", pointerEvents: "none" }} />}
                {!drawRect && !drawMenu && <div style={{ position: "absolute", left: "50%", top: 10, transform: "translateX(-50%)", padding: "5px 12px", borderRadius: 6, background: "rgba(0,0,0,0.75)", color: "#fff", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", pointerEvents: "none" }}>끌어서 빨간 네모를 그리면 레이아웃 1·2… 로 생겨요 · 넣을 것은 오른쪽 [레이아웃]에서 · 다 하면 [영역 그리기] 끄기</div>}
              </div>
            )}
            {/* 반반 화면 칸 — 끌어서 보일 곳 옮기기 (녹화 중에도) */}
            {split && !news && <div onPointerDown={dragPan} title="끌어서 보일 곳 옮기기" style={{ position: "absolute", ...rectPct(split.scr), cursor: "grab", touchAction: "none" }} />}
            {split && !news && phase === "setup" && camBox.line > 0 && (
              <div style={{ position: "absolute", background: camBox.color, ...(camBox.layout === "lr" ? { left: `calc(${(splitPos(camBox) / 1920) * 100}% - ${(camBox.line / 2 / 1920) * 100}cqw)`, top: 0, bottom: 0, width: `${(camBox.line / 1920) * 100}cqw` } : { top: `calc(${(splitPos(camBox) / 1080) * 100}% - ${(camBox.line / 2 / 1920) * 100}cqw)`, left: 0, right: 0, height: `${(camBox.line / 1920) * 100}cqw` }) }} />
            )}
            {/* 반반 나누는 파란 바 — 없앰, 창 틀로 조절 (2026-12-21 사장님) */}
            {mode === "both" && newsW && phase === "setup" && camLive && !hidK("cam") && (
              <div style={{ position: "absolute", zIndex: zOf("cam"), ...rectPct(newsW.cam.win), overflow: "hidden", background: "#000", borderRadius: wRcss(newsIts?.cam), pointerEvents: "none" }}>
                {camFill === "blur" && <video ref={camBlurV} playsInline muted style={{ position: "absolute", inset: 0, width: "100%", height: "100%", maxWidth: "none", maxHeight: "none", objectFit: "cover", filter: "blur(14px) brightness(0.8)", transform: "scale(1.1)" }} />}
              </div>
            )}
            {mode === "both" && (
              <div
                onPointerDown={split ? undefined : (e) => dragCam(e, "move")}
                title={split ? undefined : "끌어서 옮기기"}
                style={split
                  ? { position: "absolute", zIndex: zOf("cam"), ...rectPct(newsW ? newsW.cam.full : split.cam), display: phase === "setup" && camLive && !hidK("cam") ? "block" : "none" }
                  : { position: "absolute", zIndex: zOf("cam"), left: `${((camBox.cx - camBox.r) / 1920) * 100}%`, top: `${((camBox.cy - camBox.r) / 1080) * 100}%`, width: `${((camBox.r * 2) / 1920) * 100}%`, aspectRatio: "1", cursor: "move", touchAction: "none", display: phase !== "setup" || camLive ? "block" : "none" }}
              >
                {/* 녹화 중에는 캔버스에 이미 카메라가 그려지니 잡는 자리만. 두께·둥글기는 캔버스 px → 미리보기 너비 비율(cqw) */}
                <div style={{ position: "absolute", inset: 0, clipPath: newsIts ? cropCss(newsIts.cam) : undefined, borderRadius: split ? 0 : camBox.shape === "circle" ? "50%" : `${(CAM_ROUND / 1920) * 100}cqw`, overflow: "hidden", border: !split && phase === "setup" && camBox.line ? `${(camBox.line / 1920) * 100}cqw solid ${camBox.color}` : "none", background: phase === "setup" ? "#222" : "transparent" }}>
                  <video ref={camVid} playsInline muted style={{ width: "100%", height: "100%", objectFit: newsW ? "fill" : "cover", display: phase === "setup" ? "block" : "none", ...(!news && (camBox.cz ?? 1) > 1 ? { transform: `scale(${camBox.cz})`, transformOrigin: `${(camBox.kx ?? 0.5) * 100}% ${(camBox.ky ?? 0.5) * 100}%` } : {}) }} />
                  {phase === "setup" && camStill && noCamUrl && <img src={noCamUrl} alt="카메라 없음" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
                </div>
                {/* 크기 점은 녹화 전에만 — 녹화하는 모니터에 이 창이 있으면 점까지 찍히니까 */}
                {!split && phase === "setup" && <div onPointerDown={(e) => dragCam(e, "size")} title="끌어서 크기 바꾸기" style={{ position: "absolute", right: camBox.shape === "circle" ? "14.6%" : "0%", bottom: camBox.shape === "circle" ? "14.6%" : "0%", width: 14, height: 14, transform: "translate(50%, 50%)", borderRadius: 7, background: "#fff", border: `2px solid ${C.accent}`, cursor: "nwse-resize", touchAction: "none" }} />}
              </div>
            )}
            {/* 창 테두리 — 카메라 창보다 뒤(DOM 아래)에 둬야 가려지지 않는다 */}
            {/* 잠긴 소스 — 미리보기 오른쪽 위에 자물쇠 (포토샵처럼, 녹화엔 안 찍힘) */}
            {phase === "setup" && !vert916 && regionsNow().filter((r) => isLock(r.k)).map((r) => (
              <div key={`lk-${r.k}`} title="잠김 — 오른쪽 클릭 [잠금]이나 소스 줄 자물쇠로 풀어요" style={{ position: "absolute", left: `calc(${((r.rect[0] + r.rect[2]) / 1920) * 100}% - 26px)`, top: `calc(${(r.rect[1] / 1080) * 100}% + 4px)`, zIndex: 26, width: 22, height: 22, borderRadius: 4, background: "rgba(0,0,0,.65)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}><Icon name="lock" size={14} /></div>
            ))}
            {newsW && newsIts && phase === "setup" && (["scr", "cam"] as const).filter((key) => (oneK ? key === oneK : true) && !hidK(key)).map((key) => {
              const it = newsIts[key], lw = it.lw ?? 0, lc = it.lc ?? "#ffffff";
              return lw > 0 ? <div key={key} style={{ position: "absolute", ...rectPct(newsW[key].win), borderRadius: wRcss(it), border: `${(lw / 1920) * 100}cqw solid ${lc}`, boxSizing: "border-box", pointerEvents: "none", zIndex: zOf(key) }} /> : null;
            })}
            {/* 큐시트 자료 (2026-12-20 사장님) — 디스플레이와 따로인 자리 */}
            <video ref={cueVid} muted playsInline style={{ position: "absolute", ...rectPct(cueTR || cueRect()), maxWidth: "none", maxHeight: "none", objectFit: cueTR ? "cover" : "contain", background: "#000", zIndex: cueTR && cueTo ? zOf(cueTo) : zOf("cue"), borderRadius: cueTR ? (cueRR >= Math.min(cueTR[2], cueTR[3]) / 2 - 1 ? "50%" : `${(cueRR / 1920) * 100}cqw`) : undefined, pointerEvents: "none", display: phase === "setup" && cueId ? "block" : "none" }} />
            {/* 출처 자막 (미리보기) — 녹화 그림과 같은 자리 (2026-12-21) */}
            {phase === "setup" && cueId && cueCredit && (() => {
              const [rx, ry, rw, rh] = cueTR || cueRect();
              return <div style={{ position: "absolute", right: `${((1920 - rx - rw) / 1920) * 100 + (rh * 0.026 * 0.6 / 1920) * 100}%`, top: `${((ry + rh * 0.16) / 1080) * 100}%`, maxWidth: `${(rw * 0.6 / 1920) * 100}%`, padding: "0.15cqw 0.5cqw", background: "rgba(0,0,0,.55)", color: "rgba(255,255,255,.92)", fontSize: `${(Math.max(14, rh * 0.026) / 1920) * 100}cqw`, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", pointerEvents: "none", zIndex: (cueTR && cueTo ? zOf(cueTo) : zOf("cue")) + 0.5 }}>{cueCredit}</div>;
            })()}
            {/* 방송 그래픽 — 그림은 캔버스, 잡는 자리는 위에 */}
            {gfxShow && (["logo", "head", "sub", "name", "txt"] as GKey[]).map((k) => <canvas key={k} ref={(el) => { gfxCvs.current[k] = el; }} width={1920} height={1080} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: zOf(k === "name" ? "sub" : k) }} />)}
            {gfxShow && gfxItems(gxNow, pr.text, true).map((it) => {
              const sel = gSel === it.key;
              const p = gPos(camBox.gfx, it.key);
              const startEdit = () => {
                if (it.key === "logo") return pickLogo();
                if (it.key === "head") return editHead(1);
                if (it.key === "sub") return openTxt("sub");
                openTxt(it.key, it.key === "txt" ? "txt" : it.key === "name" ? "name" : undefined);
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
                  style={{ position: "absolute", ...rectPct(it.rect), zIndex: sel ? 18 : 17, cursor: "move", touchAction: "none", outline: sel ? `2px solid ${C.accent}` : "none", outlineOffset: 2 }}>
                  {false && sel && !gEdit && ( /* 작은 단추줄 — 오른쪽 텍스트 칸으로 옮김 (2026-12-21 사장님) */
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
                        return <button key={m} type="button" onClick={() => setGfx({ subMode: m === "script" ? "script" : "text" })} style={{ height: 26, padding: "0 8px", borderRadius: 4, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.text, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{m === "text" ? "직접 쓰기" : "대본 따라가기"}</button>;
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
            {gridOn && news && !curScene.look && phase === "setup" && ( /* 뉴스 배치 선 — 뉴스 배치에서만 (좌우 반반·작은 원엔 안 보임, 2026-12-21 사장님) */
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 12 }}>
                {GRID.x().map((x) => <line key={`x${x}`} x1={x} y1={0} x2={x} y2={1080} stroke="rgba(255,70,70,0.85)" strokeWidth={2} strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />)}
                {GRID.y().map((y) => <line key={`y${y}`} x1={0} y1={y} x2={1920} y2={y} stroke="rgba(255,70,70,0.85)" strokeWidth={2} strokeDasharray="10 6" vectorEffect="non-scaling-stroke" />)}
              </svg>
            )}
            {/* 뉴스 창 잡는 자리 — 고른 창은 위로, 점 8개 (Alt 또는 [자르기]면 점을 끌어 자르기) */}
            {cropHint && phase === "setup" && (() => {
              // OBS처럼 — 자르는 변은 초록 점선, 그 변에서 판 끝까지 빨간 선과 거리(px)
              const hr = cropHint.k === "bg" || cropHint.k === "bg2" || cropHint.k.startsWith("m:") ? regionsNow(true).find((r) => r.k === cropHint.k)?.rect : cropHint.k === "scr" || cropHint.k === "cam" ? newsW?.[cropHint.k].win : gfxItems(gxNow, pr.text, true).find((i) => i.key === cropHint.k)?.rect;
              if (!hr) return null;
              const [x, y, w, h] = hr, { hx, hy } = cropHint;
              const G = "#22c55e", R = "#ef4444";
              const pc = (v: number, d: number) => `${(v / d) * 100}%`;
              const lab = (n: number, l: string, t: string) => <span style={{ position: "absolute", left: l, top: t, transform: "translate(-50%, -130%)", padding: "1px 6px", borderRadius: 3, background: "#000c", color: "#fff", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>{Math.round(n)} px</span>;
              const out: React.ReactNode[] = [];
              if (hx) {
                const ex = hx < 0 ? x : x + w, my = y + h / 2;
                out.push(<div key="gx" style={{ position: "absolute", left: pc(ex, 1920), top: pc(y, 1080), height: pc(h, 1080), borderLeft: `2px dashed ${G}`, transform: "translateX(-1px)" }} />);
                const a0 = hx < 0 ? 0 : ex, a1 = hx < 0 ? ex : 1920;
                out.push(<div key="rx" style={{ position: "absolute", left: pc(a0, 1920), width: pc(a1 - a0, 1920), top: pc(my, 1080), borderTop: `2px solid ${R}` }}>{lab(a1 - a0, "50%", "0")}</div>);
              }
              if (hy) {
                const ey = hy < 0 ? y : y + h, mx = x + w / 2;
                out.push(<div key="gy" style={{ position: "absolute", top: pc(ey, 1080), left: pc(x, 1920), width: pc(w, 1920), borderTop: `2px dashed ${G}`, transform: "translateY(-1px)" }} />);
                const b0 = hy < 0 ? 0 : ey, b1 = hy < 0 ? ey : 1080;
                out.push(<div key="ry" style={{ position: "absolute", top: pc(b0, 1080), height: pc(b1 - b0, 1080), left: pc(mx, 1920), borderLeft: `2px solid ${R}` }}>{lab(b1 - b0, "0", "50%")}</div>);
              }
              return <div style={{ position: "absolute", inset: 0, zIndex: 25, pointerEvents: "none" }}>{out}</div>;
            })()}
            {/* 창 안 빈 곳 — 검정 (녹화와 같게, 2026-12-21 사장님). 빗금은 16:9 화면 밖으로 나간 부분에만 */}
            {newsW && (newsSel === "scr" ? (["cam", "scr"] as const) : (["scr", "cam"] as const)).filter((key) => (oneK ? key === oneK : key !== "cam" || camLive || phase !== "setup") && !hidK(key)).map((key) => {
              const sel = newsSel === key && phase === "setup";
              const H = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const;
              const cur = (hx: number, hy: number) => (hx && hy ? (hx === hy ? "nwse-resize" : "nesw-resize") : hx ? "ew-resize" : "ns-resize");
              return (
                <div key={key} onPointerDown={(e) => dragNews(e, key, 0, 0)} title={key === "scr" ? "화면 — 끌어서 옮기기" : "카메라 — 끌어서 옮기기"}
                  style={{ position: "absolute", ...rectPct(newsW[key].win), zIndex: sel ? 16 : 15, cursor: "move", touchAction: "none", borderRadius: wRcss(newsIts?.[key]), outline: sel ? `2px solid ${cropOn ? "#f59e0b" : C.accent}` : phase === "setup" ? "1px dashed rgba(255,255,255,0.35)" : "none", outlineOffset: -1 }}>
                  {sel && (
                    <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => fillNews(key)} title="안의 화면을 가운데·꽉 채움으로 (Ctrl+끌기로 안쪽 옮기기)"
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
          {phase === "setup" && <NewsNote />}
          {phase === "setup" && !live && <span style={{ color: C.sub, fontSize: 15 }}>모니터에 마우스를 올리면 여기에 보여요</span>}
          {phase === "count" && <span style={{ position: "absolute", fontSize: 96, fontWeight: 800, color: "#fff" }}>{count}</span>}
          {phase === "rec" && <span style={{ position: "absolute", left: 14, top: 12, display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 800, color: "#fff" }}><span style={{ width: 12, height: 12, borderRadius: 6, background: C.danger }} />녹화 중 {fmtTime(sec, false)}</span>}
        </div>
        </div>
        {gfxShow && gEdit && (() => {
          // 그래픽 글 고치기 — 큰 칸 (사장님 2026-12-18: 그래픽 위 작은 칸은 쓰기 힘듦)
          const fields: { f: "h1" | "h2" | "name" | "sub" | "txt"; label: string; ph: string }[] =
            gEdit.key === "head" ? [{ f: "h1", label: "제목 위 줄", ph: "예) 온마아파트 재건축과 그 영향" }, { f: "h2", label: "제목 아래 줄", ph: "예) 2027년도에 달라지는 것" }]
            : gEdit.key === "name" ? [{ f: "name", label: "이름표", ph: "예) 홍길동 기자" }]
            : gEdit.key === "sub" && camBox.gfx?.subMode === "script" ? [{ f: "name", label: "이름표 (위 작은 띠)", ph: "예) 홍길동 기자 · 비우면 안 보여요" }]
            : gEdit.key === "txt" ? [{ f: "txt", label: "텍스트", ph: "예) 역삼역 도보 5분" }]
            : [{ f: "name", label: "이름표 (위 작은 띠)", ph: "예) 홍길동 기자 · 비우면 안 보여요" }, { f: "sub", label: "메인텍스트", ph: "예) 자막은 언제나 진리다" }];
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
                    onChange={(e) => setGfx(x.f === "name" ? { name: e.target.value, off: { ...(camBoxRef.current.gfx?.off || {}), name: false } } : { [x.f]: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") close(true); if (e.key === "Escape") close(false); }}
                    style={{ ...input, flex: 1, height: 50, fontSize: 20, fontWeight: 700 }} />
                </label>
              )).flatMap((el, i) => {
                // 줄마다 띠·글자 색 — 큰 칸에서 바로 (2026-12-18 사장님: 위 작은 막대는 잘 안 보임). 끝의 연필 = 아무 색
                const f = fields[i].f;
                const ks: [ColKey, ColKey] = f === "h1" ? ["h1Bg", "h1Fg"] : f === "h2" ? ["h2Bg", "h2Fg"] : f === "name" ? ["nameBg", "nameFg"] : f === "txt" ? ["txtBg", "txtFg"] : ["subBg", "subFg"];
                const defs = Object.values(GFX_COL_ROWS).flat();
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
        {/* 아래 판 — OBS 독처럼 칸마다 작은 제목 하나 */}
        <div style={{ display: "grid", gridTemplateColumns: dockW.slice(0, 3).map((w) => `minmax(0, ${w}fr)`).join(" 4px "), alignItems: "stretch", gridTemplateRows: "minmax(0, 1fr)", height: 300, flexShrink: 0 }}>{/* 네 칸 같은 높이로 아래까지 · 칸 사이·위와 딱 붙여 4px (2026-12-20 사장님) */}
          {sceneDock}
          {dockGrip(1)}
          <div style={{ minWidth: 0, minHeight: 0, borderRadius: 8, border: `1px solid ${C.line}`, background: C.card, display: "flex", flexDirection: "column", position: "relative" }}>
            {dockHead(<>소스 선택</>, "src", "list", ["화면 보기", "레이아웃 보기"])}
            {/* 소스 줄 (OBS처럼) — 아이콘·종류·이름·눈. 누르면 오른쪽 칸에 그 소스의 속성 */}
            {(() => {
              // 줄 하나씩 — 화면·카메라(이름 고치기) · 배경 · 자막·로고. [리스트] 줄 / [큰 화면] 그림 칸 (2026-12-20 사장님)
              type It = { key: string; icon: string; title: string; sub?: string; on: boolean; hide?: boolean; thumb?: string; vid?: string; ren?: "scr" | "cam"; tip: string; click: () => void; dbl: () => void; eye?: () => void };
              const slotsNow = scnSlots;
              const its: It[] = [
                ...slotsNow.map((x): It => ({
                  key: `slot:${x.id}`, icon: "fitFree", title: x.name, sub: x.put ? (x.put === "scr" || x.put === "cam" ? srcRows.find((r) => r.k === x.put)?.title : gfxRows.find((g) => g[0] === x.put)?.[1]) || "" : "비어 있음",
                  on: slotSel === x.id, tip: "누르면 오른쪽 [레이아웃]에서 넣을 것 고르기 · 두 번 누르면 이름 고치기",
                  click: () => { setSlotSel(x.id); setSrcGfx(null); setSrcBg(false); }, dbl: () => setSlotRen(x.id),
                })),
                ...srcRows.map((r): It => ({
                  key: r.k, icon: r.icon, title: r.title, sub: r.name, on: !srcCue && !slotSel && !bgSel && !srcGfx && !mSel && r.k === sel, hide: r.hide, ren: r.k,
                  thumb: r.k === "scr" ? (scrFile ? (scrFile.kind === "image" ? scrFile.url : undefined) : sources.find((x) => x.id === source)?.thumb) : isCamPhoto(cam) ? camPhotos[Number(cam.slice(6))]?.url : undefined,
                  vid: r.k === "scr" && scrFile?.kind === "video" ? scrFile.url : undefined,
                  tip: "누르면 오른쪽 [레이아웃]에 속성 · 두 번 누르면 이름 고치기",
                  click: () => { setMSel(null); setSlotSel(null); setSrcSel(r.k); setSrcGfx(null); setSrcBg(false); setGSel(null); setNewsSel(camBox.layout === "news" && mode === "both" ? r.k : null); }, dbl: () => setSrcRen(r.k), eye: () => eyeSource(r.k),
                })),
                ...(!(curScene.cueOff ?? true) ? [{ key: "cue", icon: !xSrc ? "image" : xSrc === "cam" ? "camera" : isFileSrc(xSrc) ? "image" : "screen", title: xName, sub: xWhat, on: srcCue, hide: Boolean(curScene.cueHide) || vert916, tip: "누르면 오른쪽 [레이아웃]에서 넣을 것 고르기 (큐시트 자료 · 카메라 · 모니터 · 사진)",
                  click: () => { setSlotSel(null); setSrcCue(true); setSrcGfx(null); setSrcBg(false); }, dbl: () => { setSlotSel(null); setSrcCue(true); setSrcGfx(null); setSrcBg(false); }, eye: () => patchScene({ cueHide: !curScene.cueHide || undefined }) } as It] : []),
                ...(mode === "both" ? [{ key: "bg", icon: "bg", title: "배경", on: !srcCue && !slotSel && bgSel, hide: Boolean(camBox.bgOff) && (!camBox.bd2 || Boolean(camBox.bg2Off)), tip: "누르면 오른쪽에 배경 사진",
                  click: () => { setSlotSel(null); setSrcBg(true); setBgK("bg"); setSrcGfx(null); }, dbl: () => { setSlotSel(null); setSrcBg(true); setBgK("bg"); setSrcGfx(null); }, eye: () => { const b0 = camBoxRef.current, off = !(b0.bgOff && (!b0.bd2 || b0.bg2Off)); setCamBox({ ...b0, bgOff: off || undefined, bg2Off: off || undefined }); } } as It] : []),
                ...(curScene.media || []).map((m): It => {
                  const key = `m:${m.id}`, f0 = recFiles.find((x) => x.id === m.fid);
                  return { key, icon: m.kind === "video" ? "video" : m.kind === "cam" ? "camera" : m.kind === "scr" ? "screen" : "image", title: m.kind === "video" ? "동영상" : m.kind === "cam" ? "카메라" : m.kind === "scr" ? "모니터" : "이미지", sub: f0 || liveM(m) ? m.name : `${m.name} · 파일 없음 (다시 넣어 주세요)`, on: mSel === key, hide: Boolean(m.hide), thumb: f0 && m.kind === "image" ? f0.url : undefined, vid: f0 && m.kind === "video" ? f0.url : undefined,
                    tip: "미리보기에서 끌어서 옮기기 · 모서리로 크기 · Ctrl 안쪽 옮기기 · Shift 한쪽 늘리기 · Alt 자르기",
                    click: () => { setSlotSel(null); setSrcCue(false); setSrcGfx(null); setSrcBg(false); setNewsSel(null); setGSel(null); setMSel(key); }, dbl: () => {}, eye: () => patchMedia(m.id, { hide: !m.hide || undefined }) };
                }),
                ...gfxRows.map(([k, nm, ic]): It => ({
                  key: k, icon: ic, title: nm, on: !srcCue && !slotSel && !bgSel && srcGfx === k, hide: !gOn(camBox.gfx, k), tip: "누르면 오른쪽 [레이아웃]에 속성 · 두 번 누르면 글 고치기",
                  click: () => { setSlotSel(null); setSrcGfx(k); setGSel(k); setSrcBg(false); setNewsSel(null); }, dbl: () => gfxEdit(k), eye: () => gfxEye(k),
                })),
              ];
              its.sort((a, b) => layerKeys.indexOf(a.key) - layerKeys.indexOf(b.key));
              rowKeys.current = its.map((x) => x.key);
              const eyeBtn = (it: It, over = false) => it.eye && (
                <button type="button" onClick={(e) => { e.stopPropagation(); it.eye!(); }} title={it.hide ? "보이기 (녹화에 넣기)" : "숨기기 (녹화에서 빼기)"}
                  style={{ width: 28, height: 28, padding: 0, border: 0, borderRadius: 4, background: over ? "rgba(0,0,0,.6)" : "transparent", color: over ? "#fff" : "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", position: over ? "absolute" : "relative", ...(over ? { top: 4, right: 4 } : {}), flexShrink: 0 }}>
                  <Icon name="eye" size={17} />
                  {it.hide && <span style={{ position: "absolute", left: 5, right: 5, top: 13, height: 2, background: "currentColor", transform: "rotate(-40deg)" }} />}
                </button>
              );
              const renBox = (it: It, h: number) => (
                <input key={it.key} autoFocus defaultValue={it.title} maxLength={40} onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => { const v = e.currentTarget.value.trim(); const r = srcRows.find((x) => x.k === it.ren)!; patchScene(it.ren === "scr" ? { scrName: v && v !== r.type ? v : undefined } : { camName: v && v !== r.type ? v : undefined }); setSrcRen(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") setSrcRen(""); }}
                  style={{ ...input, height: h, fontSize: 13.5 }} />
              );
              return (
                <>
                <div style={{ flex: 1, padding: 4, display: "flex", flexDirection: "column", gap: 2, minHeight: 0, overflow: "auto" }}>
                  {its.map((it) => it.key.startsWith("slot:") && slotRen === it.key.slice(5) ? (
                    <input key={it.key} autoFocus defaultValue={it.title} maxLength={40} onFocus={(e) => e.currentTarget.select()}
                      onBlur={(e) => { const v = e.currentTarget.value.trim(), id = it.key.slice(5); if (v) setSlots((l) => l.map((x) => (x.id === id ? { ...x, name: v } : x))); setSlotRen(""); }}
                      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); else if (e.key === "Escape") setSlotRen(""); }}
                      style={{ ...input, height: 34, fontSize: 13.5 }} />
                  ) : it.ren && srcRen === it.ren ? renBox(it, 34) : (
                    <div key={it.key} {...dnd("row", it.key, dropRow)} onContextMenu={(e) => { if (!multi.includes(it.key)) { setMulti([]); if (it.key !== "cue") setSrcCue(false); it.click(); } openCtx(e, rowMenu(it.key), { kind: "row", key: it.key }); }} onClick={(e) => { if (e.ctrlKey || e.metaKey) { toggleMulti(it.key, slotSel ? `slot:${slotSel}` : bgSel ? bgK : srcGfx || sel); return; } setMulti([]); if (it.key !== "cue") setSrcCue(false); it.click(); }} onDoubleClick={it.dbl} title={`${it.tip} · 끌어서 순서 바꾸기 · Ctrl+누르기로 여러 개`}
                      style={{ ...dropMark("row", it.key), display: "flex", alignItems: "center", gap: 8, minWidth: 0, height: 34, flexShrink: 0, padding: "0 6px 0 10px", borderRadius: 4, background: it.on || multi.includes(it.key) ? C.sel : "transparent", color: it.on || multi.includes(it.key) ? C.selText : C.text, cursor: "pointer", opacity: it.hide ? 0.5 : 1 }}>
                      <Icon name={it.icon} size={17} />
                      <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontSize: 14 }}>
                        <b style={{ fontWeight: it.on ? 700 : 600 }}>{it.title}</b>{it.sub && <span style={{ opacity: 0.7 }}> · {it.sub}</span>}
                      </span>
                      {/* 잠금 — 눈 옆에 늘 (포토샵·OBS처럼): 잠기면 진하게, 풀리면 흐리게 (2026-12-21 사장님) */}
                      {it.key !== "bg" && isLock(it.key) && ( /* 잠겼을 때만 보임 (2026-12-21 사장님) */
                        <button type="button" onClick={(e) => { e.stopPropagation(); toggleLock(it.key); }} title={isLock(it.key) ? "잠김 — 누르면 풀려요" : "잠그기 — 미리보기에서 끌어도 안 움직여요"}
                          style={{ width: 26, height: 28, padding: 0, border: 0, borderRadius: 4, background: "transparent", color: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                          <Icon name="lock" size={15} />
                        </button>
                      )}
                      {eyeBtn(it)}
                    </div>
                  ))}
                </div>
                </>
              );
            })()}
            {/* [＋] 소스 종류 메뉴 */}
            {srcMenu && (
              <>
                <div onClick={() => setSrcMenu(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
                <div style={{ position: "absolute", left: 6, bottom: 40, zIndex: 41, minWidth: 230, padding: 4, borderRadius: 6, border: `1px solid ${C.line2}`, background: C.panel, boxShadow: "0 8px 24px rgba(0,0,0,.45)" }}>
                  {/* 소스 추가 메뉴 — 모니터 캡쳐·동영상·이미지·카메라·아래 자막·제목·로고·텍스트 (2026-12-20 사장님) */}
                  {SRC_ADD.filter(([k]) => k !== "cue" /* 화면 추가 — 메뉴에서 뺌 (2026-12-21 사장님) */).map(([k, ic, nm, sub]) => {
                    const has = k === "scr" || k === "cam" || k === "vid" || k === "img" ? false : srcHas(k), off = srcOffK(k); // 모니터·카메라·사진·동영상은 겹쳐도 더한다
                    const add = () => srcAdd(k);
                    return (
                      <button key={k} type="button" disabled={has || off} onClick={add} title={has ? "이미 있어요" : off ? "9:16 세팅에선 아직 못 넣어요" : ""}
                        style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, height: 34, padding: "0 10px", border: 0, borderRadius: 4, background: "transparent", color: has ? C.dim : C.text, fontSize: 14, fontFamily: FONT, cursor: has ? "default" : "pointer", textAlign: "left" }}
                        onMouseEnter={(e) => { if (!has) e.currentTarget.style.background = C.sel; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                        <Icon name={ic} size={17} /><span style={{ flex: 1 }}>{nm}</span><span style={{ fontSize: 12, color: C.dim }}>{has ? "있음" : sub}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "4px 6px", borderTop: `1px solid ${C.line}` }}>
              <button type="button" title="소스 추가 — 모니터 캡쳐 · 이미지 · 미디어 · 카메라" disabled={phase !== "setup"} onClick={() => setSrcMenu(true)} style={{ ...sceneFoot(phase === "setup"), width: "auto", padding: "0 8px 0 4px", gap: 3, fontSize: 12.5 }}><Icon name="plus" size={16} />소스 추가</button>
              <button type="button" title={slotSel ? "고른 레이아웃 지우기 (넣은 소스는 그 자리 그대로)" : curScene.mode === "both" ? "고른 소스 빼기" : "소스는 하나는 있어야 해요"} disabled={phase !== "setup" || (!slotSel && !srcCue && (curScene.mode !== "both" || Boolean(srcGfx)))} onClick={() => { if (slotSel) { const id = slotSel; setSlots((l) => l.filter((x) => x.id !== id)); setSlotSel(null); } else if (srcCue) { patchScene({ cueOff: true }); setSrcCue(false); } else delSource(); }} style={sceneFoot(phase === "setup" && (Boolean(slotSel) || (curScene.mode === "both" && !srcGfx)))}><Icon name="trash" size={16} /></button>
              {/* [↺ 초기값] — 세팅 오른쪽 클릭 [처음 설정으로 초기화]로 옮김 (2026-12-21 사장님) */}
              <span style={{ flex: 1 }} />
              {/* 목록 순서만 (녹화에선 카메라가 늘 화면 위) */}
              {(() => {
                const cur = slotSel ? `slot:${slotSel}` : bgSel ? bgK : srcGfx || sel;
                const l = rowKeys.current, i = l.indexOf(cur);
                const mv = (d: number) => { if (i < 0 || i + d < 0 || i + d >= l.length) return; const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; setOrder(n); };
                return (<>
                  <button type="button" title="위로" disabled={i <= 0} onClick={() => mv(-1)} style={sceneFoot(i > 0)}>↑</button>
                  <button type="button" title="아래로" disabled={i < 0 || i >= l.length - 1} onClick={() => mv(1)} style={sceneFoot(i >= 0 && i < l.length - 1)}>↓</button>
                </>);
              })()}
            </div>
          </div>
          {dockGrip(2)}
          {/* ③ 소스 선택 — 고른 소스의 속성 (장면 목록 > 소스 목록 > 소스 선택, 2026-12-20 사장님) */}
          <div style={{ minWidth: 0, minHeight: 0, borderRadius: 8, border: `1px solid ${C.line}`, background: C.card, overflow: "hidden", display: "flex", flexDirection: "column" }}>
            {dockHead(<>레이아웃{srcCue ? ` · ${xName}` : slotSel ? ` · ${scnSlots.find((x) => x.id === slotSel)?.name || ""}` : bgSel ? " · 배경" : srcGfx ? ` · ${gfxRows.find((x) => x[0] === srcGfx)?.[1] || ""}` : srcRows.find((r) => r.k === sel) ? ` · ${srcRows.find((r) => r.k === sel)!.title}` : ""}</>, "prop", "big", undefined, (() => {
              // [큐시트 적용] — 제목 자막은 대본의 # 제목 줄, 메인텍스트는 ## 줄을 따라간다. 끄면 직접 쓴 글 (2026-12-21 사장님)
              if (!srcCue && !slotSel && !bgSel && !srcGfx && !mSel && sel === "scr") {
                // 모니터 [큐시트 적용] — 카메라엔 없음 (2026-12-24 사장님 "카메라에는 큐시트 적용 안되게") — 창 안에 큐시트 번호마다 넣은 사진 (2026-12-21 사장님)
                const k0 = sel, onC = curScene.cueTo === k0;
                return (
                  <button type="button" onClick={() => { patchScene({ cueTo: onC ? undefined : k0 }); if (!onC && cuePrev < 0 && cueNums[0]) setCuePrev(cueNums[0]); }}
                    title={onC ? "끄면 원래 화면만" : "켜면 큐시트 번호(#1·#2…)마다 넣은 사진이 이 창에 나와요"}
                    style={{ display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 4, border: `1px solid ${onC ? C.accent : C.line2}`, background: onC ? C.accent : "transparent", color: onC ? "#fff" : C.text, fontSize: 12.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", flexShrink: 0 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 4, background: onC ? "#fff" : C.dim }} />큐시트 적용
                  </button>
                );
              }
              if (srcCue || slotSel || bgSel || (srcGfx !== "head" && srcGfx !== "sub")) return null;
              const isHead = srcGfx === "head";
              const on = isHead ? camBox.gfx?.headMode !== "text" : camBox.gfx?.subMode === "script";
              const pk = isHead ? "head" : "sub", pOn = !on && Boolean(preOpen[pk]);
              const tab = (act: boolean): React.CSSProperties => ({ display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 4, border: `1px solid ${act ? C.accent : C.line2}`, background: act ? C.accent : "transparent", color: act ? "#fff" : C.text, fontSize: 12.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", flexShrink: 0 });
              const lines = isHead ? (camBox.gfx?.headLines === 1 ? 1 : 2) : camBox.gfx?.subLines === 2 ? 2 : 1;
              const nOn = gOn(camBox.gfx, "name");
              const chip = (act: boolean): React.CSSProperties => ({ height: 26, padding: "0 9px", borderRadius: 4, border: `1px solid ${act ? C.sel : C.line2}`, background: act ? C.sel : "transparent", color: act ? C.selText : C.text, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", flexShrink: 0 });
              return (<>
                {/* 줄 수 · 이름표 — 제목 줄에서 바로 (2026-12-21 사장님) */}
                {([1, 2] as const).map((n) => (
                  <button key={n} type="button" style={chip(lines === n)} onClick={() => { if (isHead) { setGfx({ headLines: n === 1 ? 1 : undefined }); if (n === 1 && txtPart === "h2") setTxtPart("h1"); } else { setGfx({ subLines: n === 2 ? 2 : undefined }); if (n === 1 && txtPart === "sub2") setTxtPart("sub"); } }}>{n}줄</button>
                ))}
                {!isHead && <button type="button" style={chip(nOn)} title="이름표 (자막 위 작은 띠) 보이기·숨기기" onClick={() => { setGfx({ off: { ...(camBoxRef.current.gfx?.off || {}), name: nOn } }); if (nOn && txtPart === "name") setTxtPart("sub"); }}>이름표</button>}
                <span style={{ width: 1, height: 18, background: C.line2, margin: "0 2px", flexShrink: 0 }} />
                {/* [프리셋] 단추는 뺌 (2026-12-21 사장님) */}
                <button type="button" onClick={() => { setGfx(isHead ? { headMode: on ? "text" : undefined } : { subMode: on ? "text" : "script" }); if (!on) setPreOpen((o) => ({ ...o, [pk]: false })); }}
                  title={isHead ? "켜면 대본의 # 제목 줄대로 제목 자막이 바뀌어요 · 끄면 직접 쓴 글" : "켜면 대본의 ## 줄대로 메인텍스트가 바뀌어요 · 끄면 직접 쓴 글"}
                  style={{ display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 4, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.text, fontSize: 12.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", flexShrink: 0 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 4, background: on ? "#fff" : C.dim }} />큐시트 적용
                </button>
              </>);
            })())}
            {slotSel && (() => {
              // 레이아웃 N 의 소스 — 목록 + 아래 [＋ 추가] [삭제], 오른쪽 클릭으로도 추가 (2026-12-20 사장님)
              const sl = scnSlots.find((x) => x.id === slotSel);
              if (!sl) return null;
              const opts: [("scr" | "cam" | GKey), string, string][] = [
                ["scr", srcRows.find((r) => r.k === "scr")?.title || "모니터 캡쳐", "screen"],
                ["cam", srcRows.find((r) => r.k === "cam")?.title || "카메라", "camera"],
                ...gfxRows.map(([k, nm, ic]) => [k, nm, ic] as [GKey, string, string]),
              ];
              const filePick = () => { fillSlot(sl.id, "scr"); setTimeout(() => recFilePick.current?.click(), 0); };
              const addItems = (): CtxItem[] => [
                ...opts.map(([k, nm]): CtxItem => {
                  const full = (k === "scr" && curScene.mode === "screen") || (k === "cam" && curScene.mode === "camera");
                  const other = scnSlots.find((x) => x.put === k && x.id !== sl.id);
                  const has = list.includes(k);
                  return { label: `${nm}${full ? " · 화면 전체" : has ? " · 있음" : other ? ` · ${other.name}에서 옮기기` : ""}`, off: full || has, run: () => fillSlot(sl.id, k) };
                }),
                { label: "이미지 · 미디어 소스 (사진 · 동영상 파일)", run: filePick },
              ];
              const list = sl.items || (sl.put ? [sl.put] : []);
              const openProp = (k: SlotPut) => { setSlotSel(null); if (k === "scr" || k === "cam") { setSrcSel(k); setSrcGfx(null); } else { setSrcGfx(k); setGSel(k); } setSrcBg(false); };
              return (
                <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
                  <div onContextMenu={(e) => openCtx(e, addItems())} style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 4, display: "flex", flexDirection: "column", gap: 2 }}>
                    {list.length ? list.map((k) => {
                      const o = opts.find((x) => x[0] === k), on = sl.put === k, isFile = k === "scr" && Boolean(scrFile);
                      return (
                        <div key={k} onClick={() => !on && fillSlot(sl.id, k)} onDoubleClick={() => openProp(k)}
                          onContextMenu={(ev) => openCtx(ev, [{ label: "이것 보이기", run: () => fillSlot(sl.id, k), off: on }, { label: "속성 열기", run: () => openProp(k) }, "-", { label: "삭제 (목록에서 빼기)", red: true, run: () => dropFromSlot(sl.id, k) }])}
                          title={on ? "지금 이 레이아웃에 보이는 소스 · 두 번 누르면 속성" : "누르면 이 소스를 레이아웃에 보이기 · 두 번 누르면 속성"}
                          style={{ display: "flex", alignItems: "center", gap: 8, height: 34, flexShrink: 0, padding: "0 10px", borderRadius: 4, background: on ? C.sel : "transparent", color: on ? C.selText : C.text, cursor: "pointer" }}>
                          <Icon name={isFile ? "image" : o?.[2] || "screen"} size={17} />
                          <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontSize: 14 }}><b style={{ fontWeight: on ? 700 : 600 }}>{isFile ? "이미지 · 미디어 소스" : o?.[1] || k}</b>{isFile && <span style={{ opacity: 0.7 }}> · {scrFile!.name}</span>}</span>
                          <span style={{ fontSize: 12, opacity: on ? 0.9 : 0.5 }}>{on ? "보이는 중 ✓" : "누르면 보이기"}</span>
                        </div>
                      );
                    }) : (
                      <div style={{ padding: "18px 10px", fontSize: 13, color: C.sub, lineHeight: 1.7, textAlign: "center" }}>비어 있어요<br />아래 [＋ 추가]나 오른쪽 클릭으로 소스를 넣으세요</div>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "4px 6px", borderTop: `1px solid ${C.line}` }}>
                    <button type="button" title="소스 추가 — 여러 개 넣고 골라서 보이기" disabled={phase !== "setup"} onClick={(e) => openCtx(e, addItems())}
                      style={{ ...sceneFoot(phase === "setup"), width: "auto", padding: "0 8px 0 4px", gap: 3, fontSize: 12.5 }}><Icon name="plus" size={16} />추가</button>
                    <button type="button" title="보이는 소스를 목록에서 빼기 (소스는 그 자리 그대로)" disabled={phase !== "setup" || !sl.put} onClick={() => sl.put && dropFromSlot(sl.id, sl.put)} style={sceneFoot(phase === "setup" && Boolean(sl.put))}><Icon name="trash" size={16} /></button>
                  </div>
                </div>
              );
            })()}
            {srcCue && (
              <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, flex: 1, minHeight: 0, overflowY: "auto" }}>
                {/* 화면 3 — 넣을 것 하나 고르기 (2026-12-21 사장님) */}
                <div style={{ ...label }}>넣을 것</div>
                <select value={xSrc || "cue"} disabled={phase !== "setup"} onChange={(e) => { const v = e.target.value; if (v === "file") { recPickTo.current = "x3"; recFilePick.current?.click(); return; } patchScene({ cueSrc: v === "cue" ? undefined : v }); }}
                  style={{ ...input, height: 34, fontSize: 13.5 }}>
                  <option value="cue">큐시트 자료 (번호마다 바뀜)</option>
                  <option value="cam">카메라{cams.find((x) => x.deviceId === cam)?.label ? ` · ${cams.find((x) => x.deviceId === cam)?.label}` : ""}</option>
                  {sources.map((x) => <option key={x.id} value={x.id}>모니터 · {x.name}</option>)}
                  {recFiles.filter((f) => !f.slot).map((f) => <option key={f.id} value={f.id}>{f.kind === "image" ? "이미지" : "동영상"} · {f.name}</option>)}
                  <option value="file">사진 · 동영상 파일 고르기…</option>
                </select>
                {vert916 && <div style={{ fontSize: 12.5, color: "#f59e0b" }}>9:16 세팅에선 아직 안 나와요.</div>}
                {xSrc ? <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6 }}>이 화면엔 늘 고른 것이 나와요. 자리·크기는 미리보기에서 끌어서 정해요.</div> : <>
                <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6 }}>번호에 사진·동영상이 있으면 이 화면에 나오고, 없으면 사라져요. 프롬프터 읽는 선이 대본의 <b>#04</b> 줄에 닿으면 4번 자료가 나와요.<br />자리·크기는 미리보기에서 끌어서 정해요.</div>
                <div style={{ fontSize: 12.5, color: C.text, lineHeight: 1.6, padding: "8px 10px", borderRadius: 6, background: C.card, border: `1px solid ${C.line2}` }}>자료 넣기·바꾸기는 오른쪽 <b>[큐시트]</b> 표에서 해요.{cueNums.length > 0 && <> 지금 자료 {recFiles.filter((f) => (f.slot ?? 0) > 0).length}개 / 번호 {cueNums.length}개</>}</div>
                {phase === "setup" && <Btn small onClick={() => setCueOpen(true)}>큐시트 표 열기</Btn>}
                </>}
              </div>
            )}
            <div style={{ padding: 12, display: slotSel || srcCue ? "none" : "flex", flexDirection: "column", gap: 14, flex: 1, minHeight: 0, overflowY: "auto" }}>
              {/* [바꾸기] — 그 번호(#04 등) 자리의 파일만 다른 것으로, 큐시트 번호는 그대로 (2026-12-18 사장님) */}
              <input ref={recSwapPick} type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                const oldId = swapFor.current;
                swapFor.current = "";
                const nf = f ? recFileOf(f) : null;
                if (nf && f && oldId.startsWith("slot:")) { const sn = Number(oldId.slice(5)); liveSave(sn, f); setRecFiles((a) => [...a, { ...nf, slot: sn }]); setCuePrev(sn); cueMediaRef.current = ""; return; }
                const old = recFilesRef.current.find((x) => x.id === oldId);
                if (!nf || !old) return;
                const n = { ...nf, slot: old.slot };
                if (f) liveSave(old.slot, f);
                setRecFiles((a) => a.map((x) => (x.id === oldId ? n : x)));
                URL.revokeObjectURL(old.url);
                if (source === oldId) setSource(n.id);
                cueMediaRef.current = ""; // 큐시트가 이 번호를 다시 고르게
              }} />
              <input ref={recFilePick} type="file" accept="image/*,video/*" multiple style={{ display: "none" }} onChange={(e) => {
                const raws = [...(e.target.files || [])].filter((x) => /^(image|video)\//.test(x.type)); // 프로젝트 저장용 원본 (값을 비우면 목록도 비므로 먼저)
                const fs = raws.map(recFileOf).filter((x): x is RecFile => Boolean(x));
                e.target.value = "";
                if (!fs.length) return;
                if (recPickTo.current === "layer") { recPickTo.current = "scr"; const one = fs.map((x) => ({ ...x, slot: undefined })); setRecFiles((a) => [...a, ...one]); void addMedia(one); return; } // [소스 추가] — 새 레이어로 더한다
                if (recPickTo.current === "x3") { recPickTo.current = "scr"; const one = { ...fs[0], slot: undefined }; setRecFiles((a) => [...a, one]); patchScene({ cueSrc: one.id }); return; }
                const nf = withSlots(recFilesRef.current, fs);
                setRecFiles((a) => [...a, ...nf]);
                if (recPickTo.current === "cue") { setCuePrev(nf[0].slot ?? -1); nf.forEach((x, i) => { if (raws[i]) liveSave(x.slot, raws[i]); }); }
                else setSource(nf[0].id);
                recPickTo.current = "scr";
              }} />
          {!bgSel && srcGfx && (() => {
            const k = srcGfx, on = gOn(camBox.gfx, k), nm = gfxRows.find((x) => x[0] === k)?.[1] || "";
            const subScript = k === "sub" && camBox.gfx?.subMode === "script";
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {/* [보이기] 스위치 없음 — 목록의 눈 하나로 (2026-12-21 사장님) */}
                {/* [텍스트 칸 열기]·[줄 수] 뺌 — 오른쪽 텍스트 칸에 다 있음 (2026-12-21 사장님) */}
                {k === "logo" && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Btn small onClick={pickLogo}>{hasNewsLogo() ? "로고 그림 바꾸기" : "로고 넣기"}</Btn></div>}
                {false && (k === "head" || k === "sub") && (() => {
                  // 줄 수 — 가운데 칸에서도 바로 (2026-12-21 사장님)
                  const n0 = k === "head" ? (camBox.gfx?.headLines === 1 ? 1 : 2) : camBox.gfx?.subLines === 2 ? 2 : 1;
                  return (
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ ...label, margin: 0 }}>줄 수</span>
                      {([1, 2] as const).map((n) => (
                        <button key={n} type="button" onClick={() => { if (k === "head") { setGfx({ headLines: n === 1 ? 1 : undefined }); if (n === 1) setTxtPart("h1"); } else { setGfx({ subLines: n === 2 ? 2 : undefined }); if (n === 1 && txtPart === "sub2") setTxtPart("sub"); } }}
                          style={{ height: 30, padding: "0 14px", borderRadius: 5, border: `1px solid ${n0 === n ? C.sel : C.line2}`, background: n0 === n ? C.sel : "transparent", color: n0 === n ? C.selText : C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>{n}줄</button>
                      ))}
                    </div>
                  );
                })()}
                {(k === "head" || k === "sub") && (() => {
                  // 큐시트 만큼 칸 — 제목 자막은 대본의 # 줄(붙은 두 줄은 한 칸), 메인텍스트는 ## 줄 (2026-12-21 사장님 "#1 #2 이런 식으로")
                  // [큐시트 적용]을 켜야 큐시트 칸이 나온다 (2026-12-21 사장님)
                  const cueOn = k === "head" ? camBox.gfx?.headMode !== "text" : camBox.gfx?.subMode === "script";
                  if (!cueOn) {
                    if (!preOpen[k]) return null; // 꺼져 있으면 아무것도 없이 — 위 [큐시트 적용]·[프리셋]을 켜면 나타남 (2026-12-21 사장님)
                    const isH = k === "head";
                    const gx0 = camBox.gfx || {};
                    const two = isH ? gx0.headLines !== 1 : gx0.subLines === 2, nOn = !isH && gOn(camBox.gfx, "name");
                    // 칸에 보일 줄 — 제목: 윗줄·아랫줄 / 자막: 윗줄·아랫줄 + 이름표(작게)
                    const list: { l: string[]; n?: string }[] = isH ? gPre.head.map((x) => ({ l: x })) : gPre.sub.map((x) => ({ l: [x.t, x.t2 || ""].filter(Boolean), n: x.n }));
                    const curKey = isH ? [gx0.h1 || "", two ? gx0.h2 || "" : ""].filter(Boolean).join("\n") : [gx0.sub || "", two ? gx0.sub2 || "" : ""].filter(Boolean).join("\n") + "|" + (gx0.name || "");
                    const keyOf = (it: { l: string[]; n?: string }) => (isH ? it.l.join("\n") : it.l.join("\n") + "|" + (it.n ?? gx0.name ?? ""));
                    const apply = (i: number) => {
                      if (isH) { const x = gPre.head[i]; setGfx({ h1: x[0], h2: x[1] ?? "", ...(x[1] ? { headLines: undefined } : {}) }); }
                      else { const x = gPre.sub[i]; setGfx({ sub: x.t, sub2: x.t2 ?? "", ...(x.t2 ? { subLines: 2 as const } : {}), ...(x.n !== undefined ? { name: x.n } : {}) }); }
                    };
                    const addNow = () => {
                      if (!preNew) return;
                      const a = preNew.a.trim(), b = two ? preNew.b.trim() : "", n = preNew.n?.trim();
                      if (!a) return;
                      if (isH) { saveGPre({ ...gPre, head: [...gPre.head, b ? [a, b] : [a]] }); setGfx({ h1: a, h2: b }); }
                      else { const x: SubPre = { t: a, ...(b ? { t2: b } : {}), ...(nOn && n !== undefined ? { n } : {}) }; saveGPre({ ...gPre, sub: [...gPre.sub, x] }); setGfx({ sub: a, sub2: b, ...(x.n !== undefined ? { name: x.n } : {}) }); }
                      setPreNew(null);
                    };
                    const nowNew = () => (isH ? { a: gx0.h1 || "", b: two ? gx0.h2 || "" : "" } : { a: gx0.sub || "", b: two ? gx0.sub2 || "" : "", n: nOn ? gx0.name || "" : undefined });
                    const del = (i: number) => saveGPre(isH ? { ...gPre, head: gPre.head.filter((_, j) => j !== i) } : { ...gPre, sub: gPre.sub.filter((_, j) => j !== i) });
                    return (
                      <div>
                        <div style={{ ...label, margin: "0 0 6px" }}>프리셋 {isH ? "제목" : "자막"} <span style={{ color: C.dim, fontWeight: 600 }}>· {list.length}개 · 누르면 이 글이 나와요</span></div>
                        <div style={{ display: "grid", gridTemplateColumns: propList ? "minmax(0, 1fr)" : "repeat(auto-fill, minmax(150px, 1fr))", gap: propList ? 4 : 8 }}>
                          {list.map((it, i) => {
                            const on = keyOf(it) === curKey;
                            return (
                              <div key={i} style={{ position: "relative" }}>
                                <button type="button" title={[it.n ? `[${it.n}]` : "", ...it.l].filter(Boolean).join(" / ")} onClick={() => apply(i)}
                                  style={{ width: "100%", display: "flex", flexDirection: propList ? "row" : "column", alignItems: propList ? "center" : "flex-start", gap: propList ? 10 : 3, minHeight: propList ? 36 : 64, padding: "7px 26px 7px 9px", borderRadius: 8, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : C.card, color: C.text, fontFamily: FONT, textAlign: "left", cursor: "pointer" }}>
                                  <span style={{ fontSize: 12, fontWeight: 800, color: on ? C.accent : C.sub }}>{i + 1}</span>
                                  {it.n && <span style={{ fontSize: 11, fontWeight: 700, color: C.sub, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.n}</span>}
                                  {it.l.map((x, j) => <span key={j} style={{ fontSize: 12.5, fontWeight: j === 0 ? 700 : 500, lineHeight: 1.35, width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x}</span>)}
                                </button>
                                <button type="button" title="이 프리셋 지우기" onClick={() => del(i)}
                                  style={{ position: "absolute", top: 4, right: 4, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4, border: "none", background: "transparent", color: C.sub, cursor: "pointer" }}><Icon name="close" size={13} /></button>
                              </div>
                            );
                          })}
                          {!preNew && (
                            <button type="button" onClick={() => setPreNew({ a: "", b: "", n: nOn ? gx0.name || "" : undefined })} title="프리셋 추가"
                              style={{ minHeight: 64, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 8, border: `1px dashed ${C.line2}`, background: "transparent", color: C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>＋ 추가</button>
                          )}
                        </div>
                        {preNew && (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, padding: 8, borderRadius: 8, border: `1px solid ${C.line2}`, background: C.card }}>
                            {nOn && <input value={preNew.n ?? ""} placeholder="이름표 (예: 김민중 기자)" onChange={(e) => setPreNew({ ...preNew, n: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) addNow(); if (e.key === "Escape") setPreNew(null); }} style={{ ...input, height: 32 }} />}
                            <input autoFocus value={preNew.a} placeholder={isH ? (two ? "윗줄" : "제목") : two ? "자막 윗줄" : "자막"} onChange={(e) => setPreNew({ ...preNew, a: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) addNow(); if (e.key === "Escape") setPreNew(null); }} style={{ ...input, height: 32 }} />
                            {two && <input value={preNew.b} placeholder="아랫줄 (비워도 돼요)" onChange={(e) => setPreNew({ ...preNew, b: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) addNow(); if (e.key === "Escape") setPreNew(null); }} style={{ ...input, height: 32 }} />}
                            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                              <Btn small onClick={() => setPreNew(nowNew())}>지금 글 가져오기</Btn>
                              <Btn small onClick={() => setPreNew(null)}>취소</Btn>
                              <Btn small primary disabled={!preNew.a.trim()} onClick={addNow}>추가</Btn>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }
                  const cs = scriptCues(pr.text);
                  const items: { line: number; t: string[] }[] = [];
                  let prev = -9;
                  const want = k === "head" && hasHeadCues(pr.text) ? "head" : "cap"; // 제목 # 줄이 없으면 큐시트 clip 자막(##)을 제목으로
                  for (const c of cs) {
                    if (c.kind !== want) continue;
                    const last = items[items.length - 1];
                    if (want === "head" && c.t !== "-" && last && last.t[0] !== "-" && prev === c.line - 1 && last.t.length < 2) last.t.push(c.t);
                    else items.push({ line: c.line, t: [c.t] });
                    prev = c.line;
                  }
                  const curT = k === "head" ? [camBox.gfx?.h1 || "", camBox.gfx?.h2 || ""].filter(Boolean).join("\n") : camBox.gfx?.sub || "";
                  if (!items.length) return <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6, padding: "8px 10px", border: `1px dashed ${C.line2}`, borderRadius: 6 }}>큐시트에 자막이 없어요. 큐시트 단계에서 clip마다 자막을 넣으면 여기에 #1 · #2 … 로 나와요.</div>;
                  return (
                    <div>
                      <div style={{ ...label, margin: "0 0 6px" }}>큐시트 {k === "head" ? "제목" : "자막"} <span style={{ color: C.dim, fontWeight: 600 }}>· {items.length}개 · 대본 순서대로 바뀌어요</span></div>
                      <div style={{ display: "grid", gridTemplateColumns: propList ? "minmax(0, 1fr)" : "repeat(auto-fill, minmax(150px, 1fr))", gap: propList ? 4 : 8 }}>
                        {items.map((it, i) => {
                          const empty = it.t[0] === "-";
                          const pl = cuePick[k];
                          // 읽는 중·녹화 중엔 프롬프터가 지난 마지막 칸이 저절로 골라진다 (2026-12-21 사장님)
                          const liveL = phase !== "setup" || prOpen ? posNow().line : -1;
                          const curIt = liveL >= 0 ? [...items].reverse().find((x) => x.line <= liveL) : undefined;
                          const pickIt = pl === undefined ? undefined : [...items].reverse().find((x) => x.line <= pl);
                          const on = liveL >= 0 ? curIt?.line === it.line : pl === undefined ? i === 0 : (pickIt ?? items[0]).line === it.line; void curT;
                          if (capEdit && capEdit.k === k && capEdit.line === it.line) return (
                            <div key={it.line} style={{ display: "flex", flexDirection: "column", gap: 5, padding: "7px 9px", borderRadius: 8, border: `1px solid ${C.accent}`, background: C.card }}>
                              <span style={{ fontSize: 12, fontWeight: 800, color: C.accent }}>#{i + 1} 고치기</span>
                              {capEdit.v.map((x, j) => (
                                <input key={j} autoFocus={j === 0} value={x} placeholder={capEdit.v.length > 1 ? (j === 0 ? "윗줄" : "아랫줄") : "자막 (비우면 자막 없음)"}
                                  onChange={(ev) => setCapEdit({ ...capEdit, v: capEdit.v.map((y, q) => (q === j ? ev.target.value : y)) })}
                                  onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.nativeEvent.isComposing) saveCapEdit(); if (ev.key === "Escape") setCapEdit(null); }}
                                  style={{ ...input, height: 30 }} />
                              ))}
                              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                                <Btn small onClick={() => setCapEdit(null)}>취소</Btn>
                                <Btn small primary onClick={saveCapEdit}>저장</Btn>
                              </div>
                            </div>
                          );
                          return (
                            <div key={it.line} style={{ position: "relative" }}>
                            {phase === "setup" && <span role="button" title="이 자막 고치기 — 저장하면 큐시트에도 들어가요" onClick={() => setCapEdit({ k, line: it.line, v: empty ? [""] : [...it.t] })}
                              style={{ position: "absolute", top: propList ? "50%" : 4, transform: propList ? "translateY(-50%)" : undefined, right: 6, zIndex: 1, width: 24, height: 24, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 12, background: C.line2, color: C.text, cursor: "pointer" }}><Icon name="pen" size={14} stroke={2} /></span>}
                            <button ref={on && liveL >= 0 ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined} type="button" title={empty ? "여기부터 자막 없음 (# -)" : `${it.t.join(" / ")} — 누르면 미리보기 · 두 번 누르면 고치기`}
                              onDoubleClick={() => { if (phase === "setup") setCapEdit({ k, line: it.line, v: empty ? [""] : [...it.t] }); }}
                              onClick={() => (phase !== "setup" || prOpen ? cueGoto(it.line) : cuePickAt(it.line))}
                              style={{ display: "flex", flexDirection: propList ? "row" : "column", alignItems: propList ? "center" : "flex-start", gap: propList ? 10 : 3, minHeight: propList ? 36 : 64, padding: "7px 9px", paddingRight: phase === "setup" ? 38 : 9, width: "100%", borderRadius: 8, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : C.card, color: C.text, fontFamily: FONT, textAlign: "left", cursor: empty ? "default" : "pointer", opacity: empty ? 0.55 : 1 }}>
                              <span style={{ fontSize: 12, fontWeight: 800, color: on ? C.accent : C.sub }}>#{i + 1}</span>
                              {empty ? <span style={{ fontSize: 12.5, color: C.dim }}>자막 없음</span>
                                : it.t.map((x, j) => <span key={j} style={{ fontSize: 12.5, fontWeight: j === 0 ? 700 : 500, lineHeight: 1.35, width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x}</span>)}
                            </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                {k !== "head" && k !== "sub" && <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6 }}>
                  {k !== "logo" ? "글·줄 수·글꼴·색·모양은 오른쪽 텍스트 칸에서 고쳐요." : ""} 자리·크기는 왼쪽 미리보기에서 끌어서 바꿔요. 모든 장면에 같이 나와요.
                </div>}
              </div>
            );
          })()}
          {/* 배경 · 화면 배치 — [장면 목록]의 배경 줄 (2026-12-20 사장님, 숨긴 [자막 · 배치] 칸에서 옮김) */}
          {bgSel && (
            <div>
              {/* 배치 모양(기본·좌우 반반·뉴스) 고르기 없앰 — 2026-12-21 사장님 */}
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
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
                            <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0, paddingTop: 4 }}>{lower ? "아래 배경" : camBox.bd2 ? "위 배경" : "배경"}</span>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, flex: 1, minWidth: 0 }}>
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
                          {(!lower || camBox.bd2) && newsW && (() => {
                            // 배경마다 보이기 · 자리(X·Y·넓이·높이) · 처음대로 — 미리보기에서 배경을 끌어도 돼요 (2026-12-21 사장님)
                            const offK = lower ? "bg2Off" : "bgOff", rK = lower ? "bg2R" : "bgR";
                            const hid = Boolean(camBox[offK]);
                            return (
                              <div style={{ paddingLeft: 70, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                                <button type="button" title={hid ? "누르면 보여요" : "누르면 안 보여요"} onClick={() => setCamBox({ ...camBoxRef.current, [offK]: !hid || undefined })} style={{ height: 24, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: hid ? C.dim : C.text, fontSize: 12, fontFamily: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, position: "relative" }}><Icon name="eye" size={14} />{hid && <span style={{ position: "absolute", left: 10, width: 14, top: 11, height: 2, background: "currentColor", transform: "rotate(-40deg)" }} />}{hid ? "숨김" : "보임"}</button>
                                <span style={{ fontSize: 11.5, color: C.sub }}>미리보기에서 끌어서 옮기기 · 모서리로 크기</span>
                                <button type="button" disabled={!camBox[rK]} title={lower ? "창 아래 띠로" : "화면 전체로"} onClick={() => setCamBox({ ...camBoxRef.current, [rK]: undefined })} style={{ height: 24, padding: "0 8px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: camBox[rK] ? C.text : C.dim, fontSize: 12, fontFamily: FONT, cursor: camBox[rK] ? "pointer" : "default" }}>↺ 처음 자리</button>
                              </div>
                            );
                          })()}
                        </>
                      );
                    };
                    return (
                      <>
                        {row(false)}
                        {/* [+ 아래 배경 추가] 를 누르면 위·아래 반반, 아래 배경을 고른다 — [아래 배경 빼기]로 하나로 (2026-12-21 사장님) */}
                        {camBox.bd2 ? row(true) : null}
                        {camBox.bd2 && (
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontSize: 13.5, color: C.sub, width: 64, flexShrink: 0 }}>이어짐</span>
                            {([[0, "딱 나뉨"], [120, "부드럽게"], [320, "아주 부드럽게"]] as [number, string][]).map(([v, t]) => {
                              const on = (camBox.bgFade ?? 0) === v;
                              return <button key={v} type="button" title="위 배경과 아래 배경 사이를 그러데이션으로" onClick={() => setCamBox({ ...camBoxRef.current, bgFade: v || undefined })} style={{ height: 26, padding: "0 10px", borderRadius: 4, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accent : "transparent", color: on ? "#fff" : C.text, fontSize: 12.5, fontWeight: on ? 700 : 500, fontFamily: FONT, cursor: "pointer" }}>{t}</button>;
                            })}
                          </div>
                        )}
                        <div style={{ paddingLeft: 70 }}>
                          {camBox.bd2
                            ? <button type="button" onClick={() => setCamBox({ ...camBoxRef.current, bd2: undefined, bgR: undefined, bg2R: undefined, bg2Off: undefined })} style={{ height: 26, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>− 아래 배경 빼기</button>
                            : <button type="button" onClick={() => { const b0 = camBoxRef.current; const cur0 = b0.bd || "navy"; const nx = BG_PRESETS.find((p) => p.id !== cur0)?.id || "navy"; setCamBox({ ...b0, bd2: nx, bgR: undefined, bg2R: undefined, bg2Off: undefined, bgFade: 120 }); }} style={{ height: 26, padding: "0 10px", borderRadius: 4, border: `1px dashed ${C.line2}`, background: "transparent", color: C.text, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>＋ 아래 배경 추가</button>}
                        </div>
                        {!mine.length && <div style={{ paddingLeft: 70, fontSize: 11.5, color: C.sub }}>[+]를 눌러 배경 사진을 넣어요 ({NEWS_IMG_MAX}장까지, 위·아래 같이 써요)</div>}
                      </>
                    );
                  })()}
                  {camBox.layout !== "news" && <div style={{ fontSize: 12.5, color: C.sub }}>배경은 뉴스 배치 세팅에서 써요.</div>}
                </div>
            </div>
          )}
          {mSel && (() => {
            const m = mOf(mSel);
            if (!m) return null;
            return (
              <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: C.text }}>
                <b>{m.kind === "video" ? "동영상" : m.kind === "cam" ? "카메라" : m.kind === "scr" ? "모니터" : "이미지"} · {m.name}</b>
                {m.kind === "cam" && (() => {
                  // 더한 카메라도 기본 카메라처럼 — 카메라·사진 목록에서 고르기, 사진 넣기 (2026-12-21 사장님)
                  const pick = (id: string, name: string) => patchMedia(m.id, { dev: id, name });
                  const list = [...(cams.length ? cams.map((c) => ({ id: c.deviceId, name: (c.label || "카메라") + (camScore(c) === 1 ? " (가상 카메라)" : camScore(c) === 2 ? " (얼굴 인식용)" : ""), url: "" })) : [{ id: "", name: "기본 카메라", url: "" }]),
                    ...camPhotos.map((p, i) => ({ id: `photo:${i}`, name: `사진 · ${p.name}`, url: p.url }))];
                  return (
                    <div style={{ display: "grid", gridTemplateColumns: propList ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: propList ? 4 : 6 }}>
                      {list.map((it) => {
                        const on = (m.dev || "") === it.id || (!m.dev && it.id === (cams[0]?.deviceId ?? ""));
                        return (
                          <button key={it.id || "default"} type="button" disabled={phase !== "setup" && phase !== "rec"} onClick={() => pick(it.id, it.url ? it.name.replace(/^사진 · /, "") : it.name)} title={it.name}
                            style={{ position: "relative", padding: 0, border: `2px solid ${on ? C.accent : "transparent"}`, borderRadius: 4, background: propList ? C.card : "#000", cursor: "pointer", overflow: "hidden", minWidth: 0, ...(propList ? { display: "flex", alignItems: "center", gap: 8, textAlign: "left" } : {}) }}>
                            {it.url
                              ? <img src={it.url} alt="" style={{ width: propList ? 72 : "100%", flexShrink: 0, aspectRatio: "16 / 9", objectFit: "cover", display: "block", background: "#000" }} />
                              : <span style={{ width: propList ? 72 : "100%", flexShrink: 0, aspectRatio: "16 / 9", display: "flex", alignItems: "center", justifyContent: "center", background: "#111", color: on ? C.accent : C.sub }}><Icon name="camera" size={propList ? 20 : 26} /></span>}
                            <div style={{ fontSize: propList ? 13 : 12, color: propList ? C.text : C.sub, padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: C.card, flex: propList ? 1 : undefined, minWidth: 0 }}>{it.name}</div>
                          </button>
                        );
                      })}
                      {camPhotos.length < CAM_PHOTO_MAX && (
                        <button type="button" disabled={phase !== "setup"} onClick={() => addPhotoCam((id) => { const p = getCamPhotos()[Number(id.slice(6))]; pick(id, p?.name || "사진"); })} title="카메라 대신 사진 (프로필 사진 등)"
                          style={{ padding: propList ? "0 10px" : 8, minHeight: propList ? 40 : undefined, border: `1px dashed ${C.line2}`, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                          <Icon name="image" size={16} />카메라 대신 사진 넣기
                        </button>
                      )}
                    </div>
                  );
                })()}
                {m.kind === "scr" && (
                  <select value={m.dev || ""} onChange={(e) => { const dev = e.target.value; const name = sources.find((x) => x.id === dev)?.name || "모니터"; patchMedia(m.id, { dev, name }); }}
                    style={{ height: 30, borderRadius: 4, border: `1px solid ${C.line2}`, background: C.card, color: C.text, fontSize: 13, fontFamily: FONT }}>
                    {sources.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                )}
                <div style={{ fontSize: 12, color: C.sub, lineHeight: 1.6 }}>미리보기에서 끌어서 옮기고 모서리로 크기를 바꿔요. Ctrl+끌기 = 안쪽만 옮기기 · Shift+변 = 한쪽만 늘리기 · Alt+변 = 자르기</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" onClick={() => patchMedia(m.id, { hide: !m.hide || undefined })} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.text, fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>{m.hide ? "보이기" : "숨기기"}</button>
                  <button type="button" onClick={() => { patchMedia(m.id, null); setMSel(null); }} style={{ height: 28, padding: "0 10px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: "#f87171", fontSize: 12.5, fontFamily: FONT, cursor: "pointer" }}>삭제</button>
                </div>
              </div>
            );
          })()}
          {!mSel && !bgSel && !srcGfx && sel === "scr" && curScene.cueTo === sel && (() => {
            // 큐시트 번호마다 사진 — #1·#2… 칸에 넣고, 누르면 미리보기에 (2026-12-21 사장님)
            const nums = cueNums.length ? cueNums : [];
            const next = (nums[nums.length - 1] ?? 0) + 1;
            const put = (n: number) => { swapFor.current = `slot:${n}`; recSwapPick.current?.click(); };
            return (
              <div>
                {(() => {
                  // 움직임 · 전환 — 녹화 창은 켜기·끄기만, clip 마다는 큐시트 단계에서 (2026-12-21 사장님)
                  const fx = curScene.cueFx || {};
                  const setFx = (p: { mv?: "none"; tr?: "cut" }) => { const n = { ...fx, ...p }; patchScene({ cueFx: n.mv || n.tr ? n : undefined }); };
                  return (
                    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px 16px", marginBottom: 10 }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ ...label, margin: 0 }}>움직임</span><Toggle on={fx.mv !== "none"} onChange={(v) => setFx({ mv: v ? undefined : "none" })} /></span>
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ ...label, margin: 0 }}>전환</span><Toggle on={fx.tr !== "cut"} onChange={(v) => setFx({ tr: v ? undefined : "cut" })} /></span>
                      <span style={{ fontSize: 11.5, color: C.dim }}>clip마다 움직임·전환은 큐시트 단계에서 정해요</span>
                    </div>
                  );
                })()}
                <div style={{ ...label, margin: "0 0 6px" }}>큐시트 Clip <span style={{ color: C.dim, fontWeight: 600 }}>· {nums.length}개 · 누르면 미리보기 · 빈 clip은 원래 화면</span></div>
                <div style={{ display: "grid", gridTemplateColumns: propList ? "minmax(0, 1fr)" : "repeat(auto-fill, minmax(118px, 1fr))", gap: propList ? 4 : 8 }}>
                  {nums.map((n) => {
                    const f = recFiles.find((x) => x.slot === n);
                    const live = phase !== "setup" || prOpen; // 읽는 중·녹화 중엔 지금 나오는 번호가 저절로 골라진다 (2026-12-21 사장님)
                    const cq = scriptCues(pr.text).find((c) => c.kind === "media" && c.n === n);
                    const mvT = [cq?.mv ? mvName(cq.mv) : "", cq?.tr ? TRANS.find((x) => x[0] === cq.tr)?.[1] || "" : ""].filter(Boolean).join(" · "); // 큐시트에서 정한 이 번호의 움직임·전환
                    const on = (manCue ? cueMan : live ? cueN : cuePrev) === n;
                    return (
                      <div key={n} style={{ position: "relative" }} ref={on && live ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}>
                        <button type="button" disabled={manCue ? !f : phase !== "setup" && mediaLine(n) === undefined} onClick={() => { if (manCue) return cueManGo(n); const ml = mediaLine(n); if (live && ml !== undefined) return cueGoto(ml); if (phase !== "setup") return; if (f) { if (on) setCuePrev(-1); else if (ml !== undefined) cuePickAt(ml); else { setCuePrev(n); setScrHold(false); } } else put(n); }} title={f ? `clip ${n} ${f.name} — 누르면 미리보기` : `clip ${n} 사진·영상 넣기`}
                          style={{ width: "100%", padding: 0, borderRadius: propList ? 6 : 8, border: `2px solid ${on ? C.accent : C.line2}`, background: C.card, overflow: "hidden", cursor: "pointer", fontFamily: FONT, textAlign: "left", ...(propList ? { display: "flex", alignItems: "center", gap: 10, paddingRight: 64 } : {}) }}>
                          {propList && <div style={{ width: mvT ? 96 : 34, flexShrink: 0, paddingLeft: 8, fontSize: 12.5, fontWeight: 800, color: on ? C.accent : C.sub }}>clip {n}{mvT && <span style={{ marginLeft: 4, fontWeight: 600, color: C.dim }}>{mvT}</span>}</div>}
                          <div style={{ aspectRatio: "16 / 9", width: propList ? 72 : undefined, flexShrink: 0, background: "#111", display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, fontSize: 12.5, fontWeight: 700 }}>
                            {f ? (f.kind === "image" ? <img src={f.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <video src={f.url} muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />) : <>＋ 넣기</>}
                          </div>
                          {propList
                            ? <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: f ? C.text : C.dim, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f ? f.name : "비어 있음 · 누르면 넣기"}</div>
                            : <div style={{ padding: "4px 7px", fontSize: 12, fontWeight: 800, color: on ? C.accent : C.sub }}>clip {n}{mvT && <span style={{ marginLeft: 6, fontWeight: 600, color: C.dim }}>{mvT}</span>}</div>}
                        </button>
                        {f && phase === "setup" && <span role="button" title="이 번호 사진 빼기" onClick={() => { liveSave(f.slot, null); setRecFiles((a) => a.filter((x) => x.id !== f.id)); URL.revokeObjectURL(f.url); if (on) setCuePrev(-1); cueMediaRef.current = ""; }}
                          style={{ position: "absolute", top: propList ? "50%" : 4, transform: propList ? "translateY(-50%)" : undefined, right: propList ? 8 : 4, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 10, background: "#000c", color: "#fff", fontSize: 12, cursor: "pointer" }}>×</span>}
                        {f && phase === "setup" && <span role="button" title="다른 사진으로 바꾸기" onClick={() => { swapFor.current = f.id; recSwapPick.current?.click(); }}
                          style={{ position: "absolute", top: propList ? "50%" : 4, transform: propList ? "translateY(-50%)" : undefined, right: propList ? 32 : 28, width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 10, background: "#000c", color: "#fff", cursor: "pointer" }}><Icon name="swap" size={13} stroke={2.2} /></span>}
                      </div>
                    );
                  })}
                  {phase === "setup" && (
                    <button type="button" onClick={() => put(next)} title={`clip ${next} 에 사진·영상 넣기`}
                      style={{ minHeight: propList ? 40 : 90, borderRadius: 8, border: `1px dashed ${C.line2}`, background: "transparent", color: C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" }}>＋ clip {next} 추가</button>
                  )}
                  {/* [저장] — 큐시트 프로젝트에서 열었을 때 (2026-12-21 사장님 "저장하기 넣어줘") */}
                  {phase === "setup" && liveSaveRef.current && (
                    <div style={{ display: "flex", alignItems: "center", gap: 10, gridColumn: "1 / -1" }}>
                      <span style={{ flex: 1, textAlign: "right", fontSize: 12.5, color: saveMsg.startsWith("저장하지") ? C.danger : C.sub }}>{saveMsg || "넣고 바꾼 자료는 큐시트에도 들어가요"}</span>
                      <button type="button" onClick={() => void saveNow()} title="넣고·바꾸고·뺀 자료를 큐시트 프로젝트에 저장"
                        style={{ height: 34, padding: "0 16px", borderRadius: 6, border: 0, background: C.accent, color: "#fff", fontSize: 13.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", flexShrink: 0 }}>저장</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {!mSel && !bgSel && !srcGfx && sel === "scr" && (
            <div>
              <div style={{ ...label, marginBottom: 8 }}>녹화할 화면</div>
              {/* 두 칸 넓이는 고정 (긴 파일 이름이 칸을 늘리지 않게 — minmax(0, 1fr)) */}
              {/* [리스트 보기]면 한 줄씩 작은 그림 + 이름 (2026-12-20 사장님) */}
              <div style={{ display: "grid", gridTemplateColumns: propList ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: propList ? 4 : 6 }}>
                {sources.map((s) => (
                  <button key={s.id} type="button" onClick={() => { setSource(s.id); setScrHold(true); }} onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover("")} title={s.name} style={{ padding: 0, border: `2px solid ${source === s.id ? C.accent : "transparent"}`, borderRadius: 4, background: propList ? C.card : "#000", cursor: "pointer", overflow: "hidden", ...(propList ? { display: "flex", alignItems: "center", gap: 8, textAlign: "left" } : {}) }}>
                    <img src={s.thumb} alt="" style={{ width: propList ? 72 : "100%", flexShrink: 0, display: "block" }} />
                    <div style={{ fontSize: propList ? 13 : 12, color: propList ? C.text : C.sub, padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: C.card, flex: propList ? 1 : undefined, minWidth: 0 }}>{s.name}</div>
                  </button>
                ))}
                {/* 사진·동영상 파일 — 모니터 대신 이 화면을 녹화 */}
                {recFiles.filter((f) => f.id === source).map((f) => (
                  <div key={f.id} style={{ position: "relative", minWidth: 0 }}>
                    <button type="button" onClick={() => { motionRef.current = null; setSource(f.id); setScrHold(true); }} title={f.name} disabled={phase !== "setup" && phase !== "rec"}
                      style={{ width: "100%", padding: 0, border: `2px solid ${source === f.id ? C.accent : "transparent"}`, borderRadius: 4, background: propList ? C.card : "#000", cursor: "pointer", overflow: "hidden", ...(propList ? { display: "flex", alignItems: "center", gap: 8, textAlign: "left", paddingRight: 92 } : {}) }}>
                      {f.kind === "image"
                        ? <img src={f.url} alt="" style={{ width: propList ? 72 : "100%", flexShrink: 0, aspectRatio: "16 / 9", objectFit: "contain", display: "block", background: "#000" }} />
                        : <video src={`${f.url}#t=0.5`} muted playsInline preload="metadata" style={{ width: propList ? 72 : "100%", flexShrink: 0, aspectRatio: "16 / 9", objectFit: "contain", display: "block", background: "#000" }} />}
                      <div style={{ fontSize: propList ? 13 : 12, color: C.sub, padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: C.card, flex: propList ? 1 : undefined, minWidth: 0 }}><b style={{ color: C.accent }}>#{String(f.slot ?? 0).padStart(2, "0")}</b> {f.kind === "image" ? "사진" : "동영상"} · {f.name}</div>
                    </button>
                    {phase === "setup" && (
                      <button type="button" title={`#${String(f.slot ?? 0).padStart(2, "0")} 자리의 사진·동영상을 다른 것으로 (번호는 그대로)`} onClick={() => { swapFor.current = f.id; recSwapPick.current?.click(); }}
                        style={{ position: "absolute", top: propList ? "calc(50% - 11px)" : 4, right: 30, height: 22, padding: "0 7px", borderRadius: 11, border: 0, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 11.5, fontWeight: 700, fontFamily: FONT, lineHeight: "22px", cursor: "pointer" }}>바꾸기</button>
                    )}
                    {phase === "setup" && (
                      <button type="button" title="목록에서 빼기" onClick={() => {
                        liveSave(f.slot, null);
                        setRecFiles((a) => a.filter((x) => x.id !== f.id));
                        URL.revokeObjectURL(f.url);
                        if (source === f.id) setSource(sources[0]?.id || "");
                      }}
                        style={{ position: "absolute", top: propList ? "calc(50% - 11px)" : 4, right: 4, width: 22, height: 22, padding: 0, borderRadius: 11, border: 0, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 14, lineHeight: "22px", cursor: "pointer" }}>×</button>
                    )}
                  </div>
                ))}
              </div>
              {isFileSrc(source) && recFiles.find((x) => x.id === source)?.kind === "video" && (
                <div style={{ marginTop: 6, fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>동영상은 녹화를 시작하면 처음부터 되풀이 재생돼요. 소리는 [PC 소리]로 녹화에 들어가요.</div>
              )}
            </div>
          )}
          {!mSel && !bgSel && !srcGfx && sel === "cam" && (
            <div>
              {/* 카메라도 모니터처럼 목록에서 고르기 (2026-12-21 사장님) */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <span style={{ ...label, flex: 1 }}>카메라</span>
                <SettingsBtn what="camera" onOpen={setSetOpened} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: propList ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: propList ? 4 : 6, marginBottom: 8 }}>
                {[...(cams.length ? cams.map((c) => ({ id: c.deviceId, name: (c.label || "카메라") + (camScore(c) === 1 ? " (가상 카메라)" : camScore(c) === 2 ? " (얼굴 인식용)" : ""), url: "" })) : [{ id: "", name: "기본 카메라", url: "" }]),
                  ...camPhotos.map((p, i) => ({ id: `photo:${i}`, name: `사진 · ${p.name}`, url: p.url }))].map((it) => {
                  const on = cam === it.id || (!cam && it.id === (cams[0]?.deviceId ?? ""));
                  return (
                    <button key={it.id || "default"} type="button" disabled={phase !== "setup" && phase !== "rec"} onClick={() => setCam(it.id)} title={it.name}
                      style={{ position: "relative", padding: 0, border: `2px solid ${on ? C.accent : "transparent"}`, borderRadius: 4, background: propList ? C.card : "#000", cursor: "pointer", overflow: "hidden", minWidth: 0, ...(propList ? { display: "flex", alignItems: "center", gap: 8, textAlign: "left" } : {}) }}>
                      {it.url
                        ? <img src={it.url} alt="" style={{ width: propList ? 72 : "100%", flexShrink: 0, aspectRatio: "16 / 9", objectFit: "cover", display: "block", background: "#000" }} />
                        : <span style={{ width: propList ? 72 : "100%", flexShrink: 0, aspectRatio: "16 / 9", display: "flex", alignItems: "center", justifyContent: "center", background: "#111", color: on ? C.accent : C.sub }}><Icon name="camera" size={propList ? 20 : 26} /></span>}
                      <div style={{ fontSize: propList ? 13 : 12, color: propList ? C.text : C.sub, padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: C.card, flex: propList ? 1 : undefined, minWidth: 0 }}>{it.name}</div>
                      {/* 좌우·상하 반전은 미리보기 오른쪽 클릭 [변환]에서 (줄 단추는 뺌, 2026-12-21 사장님) */}
                      {isCamPhoto(it.id) && phase === "setup" && (
                        <span role="button" title="이 사진 지우기" onClick={(e) => {
                          e.stopPropagation();
                          const i = Number(it.id.slice(6));
                          removeCamPhoto(i);
                          setCamPhotos(getCamPhotos());
                          if (cam === it.id || (isCamPhoto(cam) && Number(cam.slice(6)) > i)) setCam(cam === it.id ? cams[0]?.deviceId ?? "" : `photo:${Number(cam.slice(6)) - 1}`);
                        }} style={{ position: "absolute", top: 3, left: 3, width: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 9, background: "#000c", color: "#fff", fontSize: 12, cursor: "pointer", zIndex: 1 }}>×</span>
                      )}
                      {on && (
                        <span role="button" title="카메라 보정 — 밝기·색·피부·배경" onClick={(e) => { e.stopPropagation(); setFxOpen(true); }}
                          style={{ ...(propList ? { marginRight: 8 } : { position: "absolute", top: 4, right: 4 }), width: 30, height: 30, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 6, border: `1px solid ${camFxOn(camFxNow) ? C.accent : C.line2}`, background: camFxOn(camFxNow) ? "rgba(59,130,246,0.18)" : "rgba(0,0,0,0.4)", color: camFxOn(camFxNow) ? C.accent : C.text, cursor: "pointer" }}>
                          <Icon name="adjust" size={17} />
                        </span>
                      )}
                    </button>
                  );
                })}
                {camPhotos.length < CAM_PHOTO_MAX && (
                  <button type="button" disabled={phase !== "setup"} onClick={() => addPhotoCam()} title="카메라 대신 사진 (프로필 사진 등)"
                    style={{ padding: propList ? "0 10px" : 8, minHeight: propList ? 40 : undefined, border: `1px dashed ${C.line2}`, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 12.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                    <Icon name="image" size={16} />카메라 대신 사진 넣기
                  </button>
                )}
              </div>
              {/* [카메라 대신 이 사진이 나와요 · 사진 더 넣기 · 이 사진 지우기] 줄 뺌 — 위 목록에서 넣고(＋)·지우고(×) (2026-12-21 사장님) */}
              {fxOpen && (
                // 카메라 보정 창 — 가운데에 뜬다 (2026-12-21 사장님), 뒤를 어둡게 하지 않아 미리보기를 보며 고친다
                <div style={{ position: "fixed", left: "50%", top: "50%", transform: `translate(calc(-50% + ${fxOff[0]}px), calc(-50% + ${fxOff[1]}px))`, zIndex: 60, width: 420, height: "min(720px, calc(100vh - 110px))", display: "flex", flexDirection: "column", borderRadius: 10, border: `1px solid ${C.line2}`, background: C.panel, boxShadow: "0 12px 40px rgba(0,0,0,.55)" }}>
                  <div title="끌어서 옮기기" onPointerDown={(e) => {
                    // 머리줄을 끌어 창 옮기기 (2026-12-21 사장님)
                    if ((e.target as HTMLElement).closest("button")) return;
                    const x0 = e.clientX, y0 = e.clientY, [ox, oy] = fxOff;
                    const mv = (ev: PointerEvent) => setFxOff([ox + ev.clientX - x0, oy + ev.clientY - y0]);
                    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
                    window.addEventListener("pointermove", mv);
                    window.addEventListener("pointerup", up);
                  }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: `1px solid ${C.line}`, cursor: "move", userSelect: "none", touchAction: "none" }}>
                    <Icon name="adjust" size={17} />
                    <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: C.text }}>카메라 보정</span>
                    <button type="button" onClick={() => setFxOpen(false)} title="닫기" style={{ width: 30, height: 30, padding: 0, borderRadius: 6, border: 0, background: "transparent", color: C.sub, fontSize: 20, cursor: "pointer" }}>×</button>
                  </div>
                  <div style={{ padding: 12, overflowY: "auto", minHeight: 0, flex: 1, scrollbarGutter: "stable" }}><CamFxPanel bare /></div>
                </div>
              )}
              {setOpened === "camera" && <SettingsNote what="camera" />}
              {camErr && (
                <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 6, background: "rgba(239,68,68,0.10)", border: `1px solid ${C.danger}`, fontSize: 13.5, lineHeight: 1.6 }}>
                  {camErr === "denied" ? <>윈도우에서 <b>카메라 사용이 꺼져 있어요.</b> [설정] → [개인 정보 및 보안] → [카메라]에서 <b>“앱이 카메라에 액세스하도록 허용”</b>을 켜 주세요.</>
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
            </div>
          </div>
          {/* 자막·배치 칸은 숨김 (2026-12-20 사장님) — 코드는 그대로 둠 */}
          {SHOW_CAP_DOCK && dock("자막 · 배치", <>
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
                {SHOW_916 && row("화면 비율", <>
                  <button type="button" disabled={phase !== "setup"} onClick={() => patchScene({ ar: undefined })} style={sm(!vert916)}>16:9 유튜브</button>
                  {SHOW_916
                    ? <button type="button" disabled={phase !== "setup"} onClick={() => patchScene({ ar: "9:16" })} style={sm(vert916)}>9:16 릴스·쇼츠</button>
                    : <button type="button" disabled title="쇼츠·릴스 — 준비중이에요" style={sm(false, true)}>9:16 세로 · 준비중</button>}
                </>)}
                {row("자막/로고 보이기", <>{tog("head", "제목 자막")}{tog("sub", "메인텍스트")}{tog("logo", "로고")}{!hasNewsLogo() && <button type="button" onClick={pickLogo} title="내 로고 그림 넣기" style={sm(false)}>로고 넣기</button>}</>)}
              </div>
            );
          })()}
          </>)}
        </div>
        </div>
        {/* 미리보기·프롬프터 경계 — 끌어서 프롬프터 넓이 바꾸기, 두 번 누르면 처음대로 */}
        <div onPointerDown={dragSplit} onDoubleClick={() => saveLeftW(LEFT_W)} title="끌어서 프롬프터 넓이 바꾸기 (두 번 누르면 처음대로)"
          onMouseEnter={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = C.accent; }}
          onMouseLeave={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = C.line; }}
          style={{ width: 16, flexShrink: 0, cursor: "col-resize", display: "flex", justifyContent: "center", touchAction: "none" }}>
          <div style={{ width: 2, borderRadius: 1, background: C.line }} />
        </div>
        {txtK && (() => {
          // 텍스트 칸 — 편집기 [텍스트]와 같은 칸이 오른쪽 칸(큐시트·프롬프터·소리) 위에 덮인다. 뒤의 녹화·프롬프터는 그대로 (2026-12-21 사장님)
          const k = txtK, gx = camBox.gfx || {};
          const headOne = gx.headLines === 1, subTwo = gx.subLines === 2;
          const parts: [PartKey, string][] = k === "head" ? (headOne ? [["h1", "제목"]] : [["h1", "윗줄"], ["h2", "아랫줄"]]) : k === "sub" ? (([["sub", "자막"], ["name", "이름표"]]) as [PartKey, string][]).filter(([p]) => p !== "name" || gOn(gx, "name")) : [["txt", "텍스트"]];
          const part = parts.some((p) => p[0] === txtPart) ? txtPart : parts[0][0];
          const [s1, s2] = scriptHeads(pr.text);
          // 정렬 — 글자 칸은 "없으면 가운데"로 보지만, 녹화 그림은 제목만 가운데·나머지는 왼쪽이 처음 모양. 처음 모양을 칸에 그대로 보이고, 가운데는 꼭 적어 둔다 (2026-12-24 사장님 "정렬 작동이 안됨")
          const defAl = part === "h1" || part === "h2" ? undefined : "left";
          const look: TextLook = { font: "Pretendard", bold: true, outlineWidth: 0, color: partFg(gx, part), ...(gx.looks?.[part] || {}), align: gx.looks?.[part]?.align ?? defAl };
          const setLook = (lk: TextLook | undefined) => { const g1 = camBoxRef.current.gfx || {}; const l = { ...(g1.looks || {}) }; if (lk) l[part] = lk; else delete l[part]; setGfx({ looks: l }); };
          const sample = part === "h1" ? gx.h1 ?? s1 : part === "h2" ? gx.h2 ?? s2 : part === "name" ? gx.name || "이름표" : part === "sub" ? (gx.subMode === "script" ? firstCap(pr.text) : gx.sub) || "메인텍스트" : part === "sub2" ? gx.sub2 || "메인텍스트" : gx.txt || "텍스트";
          const field = (v: string, set: (x: string) => void, ph: string, first: boolean, rows = 1) => (
            <textarea key={first ? `f${txtFocus}` : undefined} autoFocus={first && txtFocus > 0} value={v} rows={rows} placeholder={ph}
              onChange={(e) => set(rows === 1 ? e.target.value.replace(/\n/g, " ") : e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (rows === 1 && e.key === "Enter") e.preventDefault(); }}
              style={{ ...input, height: "auto", minHeight: 40, padding: "8px 10px", lineHeight: 1.5, resize: "vertical", fontSize: 15 }} />
          );
          const chip = (on: boolean): React.CSSProperties => ({ height: 30, padding: "0 12px", borderRadius: 5, border: `1px solid ${on ? C.sel : C.line2}`, background: on ? C.sel : "transparent", color: on ? C.selText : C.text, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer" });
          const top = (
            <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.line}`, display: "flex", flexDirection: "column", gap: 8 }}>
              {k === "head" && (<>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ ...label, flex: 1 }}>줄 수</span>
                  {([1, 2] as const).map((n) => <button key={n} type="button" onClick={() => { setGfx({ headLines: n === 1 ? 1 : undefined }); if (n === 1) setTxtPart("h1"); }} style={chip((headOne ? 1 : 2) === n)}>{n}줄</button>)}
                </div>
                {!headOne && <span style={label}>윗줄</span>}
                {field(gx.h1 ?? s1, (v) => setGfx({ h1: v }), headOne ? "제목" : "제목 윗줄", txtPart !== "h2")}
                {!headOne && <span style={label}>아랫줄</span>}
                {!headOne && field(gx.h2 ?? s2, (v) => setGfx({ h2: v }), "제목 아랫줄", txtPart === "h2")}
                <span style={{ fontSize: 12, color: C.dim }}>대본에 # 줄이 있으면 읽는 동안은 그 글이 나와요.</span>
              </>)}
              {k === "sub" && (<>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ ...label, flex: 1 }}>줄 수</span>
                  {([1, 2] as const).map((n) => <button key={n} type="button" onClick={() => { setGfx({ subLines: n === 2 ? 2 : undefined }); if (n === 1 && txtPart === "sub2") setTxtPart("sub"); }} style={chip((subTwo ? 2 : 1) === n)}>{n}줄</button>)}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ ...label, flex: 1 }}>자막</span>
                  {(["script", "text"] as const).map((m) => <button key={m} type="button" onClick={() => setGfx({ subMode: m === "script" ? "script" : "text" })} style={chip((gx.subMode === "script") === (m === "script"))}>{m === "script" ? "대본 따라가기" : "직접 쓰기"}</button>)}
                </div>
                {gx.subMode === "script"
                  ? <span style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6 }}>프롬프터 대본의 ## 줄을 읽는 대로 따라가요.{subTwo ? " 두 줄이면 가운데에서 나눠요." : ""}</span>
                  : (<>
                    {field(gx.sub || "", (v) => setGfx({ sub: v }), subTwo ? "메인텍스트 윗줄" : "메인텍스트", txtPart !== "name" && txtPart !== "sub2")}
                    {subTwo && field(gx.sub2 || "", (v) => setGfx({ sub2: v }), "메인텍스트 아랫줄", txtPart === "sub2")}
                  </>)}
                {(() => {
                  // 이름표 쓰기·안 쓰기 — 이름 옆 스위치 (2026-12-21 사장님)
                  const nOn = gOn(gx, "name");
                  return (<>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ ...label, flex: 1 }}>이름표</span>
                      <Toggle on={nOn} onChange={(v) => { setGfx({ off: { ...(camBoxRef.current.gfx?.off || {}), name: !v } }); if (!v && txtPart === "name") setTxtPart("sub"); }} />
                    </div>
                    {nOn && field(gx.name || "", (v) => setGfx({ name: v }), "예: 김민중 기자", txtPart === "name")}
                  </>);
                })()}
              </>)}
              {k === "txt" && (<><span style={label}>텍스트</span>{field(gx.txt || "", (v) => setGfx({ txt: v }), "텍스트", true, 2)}</>)}
              {parts.length > 1 && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <span style={{ ...label, flex: 1 }}>배경·글자 모양을 고칠 곳</span>
                  {parts.map(([p, n]) => <button key={p} type="button" onClick={() => setTxtPart(p)} style={chip(p === part)}>{n}</button>)}
                </div>
              )}
              {(() => {
                // 글 뒤 배경 — 처음 모양 · 없음 · 샘플 · 내 사진 · [＋] (2026-12-21 사장님 "사진은 다 정할 수 있게", 단순하게)
                void bandVer;
                const cur = gx.band?.[part] ?? (gx.noBand?.[part] ? "none" : "");
                const pick = (v: string) => { const n = { ...(gx.band || {}) }; if (v) n[part] = v; else delete n[part]; const nb = { ...(gx.noBand || {}) }; delete nb[part]; noteNews(); setGfx({ band: n, noBand: nb }); };
                const tile = (v: string, title: string, inner: React.ReactNode, del?: () => void) => (
                  <div key={v || "def"} style={{ position: "relative" }}>
                    <button type="button" title={title} onClick={() => pick(v)}
                      style={{ width: 68, height: 32, padding: 0, borderRadius: 4, border: `2px solid ${cur === v ? C.accent : C.line2}`, background: "#3a3b40", overflow: "hidden", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.text, fontSize: 11.5, fontWeight: 700, fontFamily: FONT }}>{inner}</button>
                    {del && <span role="button" title="이 사진 지우기" onClick={del} style={{ position: "absolute", top: -6, right: -6, width: 16, height: 16, borderRadius: 8, background: "#000", color: "#fff", fontSize: 11, lineHeight: "16px", textAlign: "center", cursor: "pointer" }}>×</span>}
                  </div>
                );
                const mine = getBandImgs();
                return (
                  <>
                    <span style={{ ...label, marginTop: 4 }}>배경</span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {tile("", "처음 모양", "처음")}
                      {tile("none", "배경 없이 글자만", "없음")}
                      {BAND_SAMPLES.map(([v, n]) => tile(v, n, <img src={bandThumb(v)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />))}
                      {mine.map((m) => tile(`u:${m.id}`, "내 사진", <img src={m.url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />, () => { removeBandImg(m.id); if (cur === `u:${m.id}`) pick(""); setBandVer((v) => v + 1); }))}
                      {mine.length < BAND_IMG_MAX && (
                        <button type="button" title="배경 사진 넣기 (PNG·JPG — 투명한 곳은 그대로)" onClick={() => {
                          const inp = document.createElement("input");
                          inp.type = "file";
                          inp.accept = "image/*";
                          inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; try { const id = await addBandImgFile(f); setBandVer((v) => v + 1); pick(`u:${id}`); } catch (er) { alert((er as Error).message); } };
                          inp.click();
                        }} style={{ width: 68, height: 32, borderRadius: 4, border: `1px dashed ${C.line2}`, background: "transparent", color: C.sub, fontSize: 18, cursor: "pointer" }}>＋</button>
                      )}
                    </div>
                    {/* 자유 색상 — 아무 색이나 (2026-12-21 사장님) */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: cur.startsWith("c:") ? C.accent : C.sub }}>자유 색상</span>
                      <div style={{ borderRadius: 8, outline: cur.startsWith("c:") ? `2px solid ${C.accent}` : "none", outlineOffset: 1 }}>
                        <ColorPick value={cur.startsWith("c:") ? cur.slice(2) : "#2F6BFF"} onChange={(hex) => pick(`c:${hex.toLowerCase()}`)} />
                      </div>
                    </div>
                    <span style={{ fontSize: 12, color: C.dim }}>사진은 자막 칸에 맞춰 늘어나요 (양 끝 모양은 그대로).</span>
                  </>
                );
              })()}
              {gx.looks?.[part] && <div><button type="button" onClick={() => setLook(undefined)} style={chip(false)}>↺ 글자 모양 처음대로</button></div>}
            </div>
          );
          return (
            <div className="gsv-txt-ov" style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: leftW, zIndex: 40, display: "flex", borderRadius: 6, overflow: "hidden", border: `1px solid ${C.line2}`, boxShadow: "0 8px 30px rgba(0,0,0,0.45)" }}>
              <style>{".gsv-txt-ov > aside { width: 100% !important; border-left: 0 !important; }"}</style>
              <TextTabs title="텍스트" kind="layer" onClose={() => { setSrcGfx(null); setGSel(null); }} basicTop={top} sample={sample} pxPer100={Math.round(PART_BASE[part] * gPos(gx, k).s)}
                kindTabs={<span style={{ fontSize: 17, fontWeight: 800, whiteSpace: "nowrap" }}>텍스트 <span style={{ fontSize: 13.5, color: C.sub, fontWeight: 700 }}>{GFX_NAMES[k]} · {parts.find((p) => p[0] === part)?.[1]}</span></span>}
                look={look} onLook={(patch) => setLook({ ...(camBoxRef.current.gfx?.looks?.[part] || {}), ...patch, ...("align" in patch && !patch.align ? { align: "center" as const } : {}) })}
                onPresetLook={(lk: SubLook) => setLook({ ...lk, size: camBoxRef.current.gfx?.looks?.[part]?.size })} />
            </div>
          );
        })()}
        <div style={{ width: leftW, flexShrink: 0, minWidth: 0, minHeight: 0, overflowY: "auto" }}><div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {phase === "setup" && scriptCues(pr.text).some((c) => c.kind !== "head") && (() => {
          // 큐시트 보기 — 프롬프터 바로 위 (2026-12-20 사장님) · 대본의 큐를 표로, 빠진 자료·모르는 표시 알림
          const L = scriptLines(pr.text), cues = scriptCues(pr.text);
          const charsTo = (line: number) => L.slice(0, line).reduce((n, l) => n + (l.t.startsWith("#") ? 0 : l.t.replace(/\s/g, "").length), 0);
          const tm = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
          const missing = cues.filter((c) => c.kind === "media" && c.n! > 0 && !recFiles.some((f) => f.slot === c.n));
          const unknown = cues.filter((c) => c.kind === "unknown");
          return (
            <div style={{ borderRadius: 6, border: `1px solid ${missing.length ? C.danger : C.line2}`, background: C.card }}>
              <button type="button" onClick={() => setCueOpen(!cueOpen)} title={missing.length ? `없는 자료: ${missing.map((c) => `#${String(c.n).padStart(2, "0")}`).join(" ")}` : undefined} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", whiteSpace: "nowrap", minWidth: 0, border: 0, background: "transparent", color: C.text, fontSize: 14.5, fontWeight: 800, fontFamily: FONT, cursor: "pointer", textAlign: "left" }}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>큐시트 <span style={{ fontWeight: 500, color: C.sub, fontSize: 13 }}>· 자료 {cues.filter((c) => c.kind === "media").length} · 자막 {cues.filter((c) => c.kind === "cap").length}</span></span>
                {/* 좁은 칸에서도 한 줄 — 빠진 번호는 개수만, 전체는 마우스를 올리면 (2026-12-20 사장님) */}
                {missing.length > 0 && <span style={{ fontSize: 12.5, color: C.danger, flexShrink: 0 }}>자료 {missing.length}개 없음</span>}
                {unknown.length > 0 && <span style={{ fontSize: 12.5, color: "#f59e0b", flexShrink: 0 }}>모르는 표시 {unknown.length}</span>}
                <span style={{ color: C.sub }}>{cueOpen ? "▾" : "▸"}</span>
              </button>
              {cueOpen && (
                <div style={{ padding: "0 12px 10px", maxHeight: 220, overflow: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead><tr style={{ color: C.sub, textAlign: "left" }}><th style={{ padding: "4px 6px", width: 52 }}>시각</th><th style={{ padding: "4px 6px", width: 210 }}>자료 <span style={{ fontWeight: 500 }}>(큐시트 자료 칸)</span></th><th style={{ padding: "4px 6px" }}>자막</th></tr></thead>
                    <tbody>
                      {(() => {
                        // 큐마다 한 줄 — 그때의 자료·자막
                        // 자료 칸에서 바로 넣기·바꾸기·빼기, 줄을 누르면 위 미리보기에 그 번호 (2026-12-21 사장님)
                        const small = { height: 24, padding: "0 7px", borderRadius: 4, border: `1px solid ${C.line2}`, background: "transparent", color: C.sub, fontSize: 12, fontWeight: 700, fontFamily: FONT, cursor: "pointer", flexShrink: 0 } as const;
                        let mediaN = -1, cap = "";
                        return cues.filter((c) => c.kind !== "head").map((c, i) => {
                          let bad = "", here = false;
                          if (c.kind === "media") { mediaN = c.n ?? 0; here = true; }
                          else if (c.kind === "cap") cap = c.t;
                          else bad = "yellow";
                          const f = mediaN > 0 ? recFiles.find((x) => x.slot === mediaN) : undefined;
                          if (here && mediaN > 0 && !f) bad = "red";
                          const tag = `#${String(mediaN).padStart(2, "0")}`;
                          const cell = c.kind === "unknown" ? <>모르는 표시: {c.t}</>
                            : mediaN < 0 ? <span style={{ color: C.dim }}>없음</span>
                            : mediaN === 0 ? <span style={{ color: C.sub }}>#00 자료 숨김</span>
                            : (
                              <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, opacity: here ? 1 : 0.6 }}>
                                <b style={{ color: f ? C.accent : C.danger, flexShrink: 0 }}>{tag}</b>
                                {f ? (f.kind === "image"
                                  ? <img src={f.url} alt="" title={f.name} style={{ width: 40, height: 22, objectFit: "cover", borderRadius: 3, flexShrink: 0, background: "#000" }} />
                                  : <video src={`${f.url}#t=0.5`} title={f.name} muted playsInline preload="metadata" style={{ width: 40, height: 22, objectFit: "cover", borderRadius: 3, flexShrink: 0, background: "#000" }} />)
                                  : <span style={{ flex: 1, fontSize: 12.5 }}>자료 없음</span>}
                                {here && <>
                                  {f && <span style={{ flex: 1 }} />}
                                  <button type="button" onClick={(e) => { e.stopPropagation(); swapFor.current = f ? f.id : `slot:${mediaN}`; recSwapPick.current?.click(); }} style={{ ...small, ...(f ? {} : { borderColor: C.danger, color: C.danger }) }}>{f ? "바꾸기" : "넣기"}</button>
                                  {f && <button type="button" title="이 번호의 자료 빼기" onClick={(e) => { e.stopPropagation(); const id = f.id; liveSave(f.slot, null); setRecFiles((a) => a.filter((x) => x.id !== id)); URL.revokeObjectURL(f.url); if (source === id) setSource(sources[0]?.id || ""); }} style={small}>×</button>}
                                </>}
                              </div>
                            );
                          const pn = mediaN;
                          return (
                            <tr key={i} onClick={phase !== "setup" || prOpen ? () => { cueGoto(c.line); if (manCue && pn > 0) cueManGo(pn, true); } : () => (pn > 0 && cuePrev === pn && cuePick.sub === c.line ? setCuePrev(-1) : cuePickAt(c.line))} title={pn > 0 ? "누르면 위 미리보기에 이 번호 (한 번 더 누르면 끄기)" : undefined}
                              style={{ borderTop: `1px solid ${C.line2}`, color: bad === "red" ? C.danger : bad === "yellow" ? "#f59e0b" : C.text, cursor: pn > 0 ? "pointer" : undefined, background: pn > 0 && cuePrev === pn ? "rgba(59,130,246,0.10)" : undefined }}>
                              <td style={{ padding: "5px 6px", color: C.sub }}>{tm(charsTo(c.line) / Math.max(1, pr.cps))}</td>
                              <td style={{ padding: "4px 6px" }}>{cell}</td>
                              <td style={{ padding: "5px 6px" }}>{c.kind === "unknown" ? "" : cap}</td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                  <button type="button" onClick={() => { recPickTo.current = "cue"; recFilePick.current?.click(); }}
                    style={{ width: "100%", marginTop: 8, minHeight: 34, border: `1px dashed ${C.line2}`, borderRadius: 4, background: "transparent", color: C.sub, fontSize: 13, fontWeight: 700, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                    <Icon name="image" size={16} />사진 · 동영상 여러 개 넣기 (빈 번호부터)
                  </button>
                  <div style={{ marginTop: 8, fontSize: 12, color: C.sub, lineHeight: 1.6 }}>대본에 <b>#01</b> = [큐시트 자료] 자리에 자료 1번 · <b>#00</b> = 자료 숨김 · <b>## 글</b> = 메인텍스트 · <b># 제목</b> = 제목 자막. 프롬프터의 파란 선이 그 줄에 닿으면 바뀌어요. 시각은 빠르기로 셈한 대략이에요.</div>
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
        {/* 마이크·PC 소리 — 프롬프터 아래 (2026-12-19 사장님) */}
          {dock("소리", <>
          <div>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
              <span style={{ ...label, flex: 1 }}>마이크</span>
              <span style={{ fontSize: 12.5, color: C.sub, fontVariantNumeric: "tabular-nums", marginRight: 10 }}>{dbText(micVol, micMuted)}</span>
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
            {/* OBS 오디오 믹서처럼 — 막대 · 눈금 · 무음 · 크기 (2026-12-21 사장님) */}
            {/* 녹화 중엔 녹화가 연 마이크를 같이 쓴다 (마이크를 두 번 열지 않게, 2026-12-21) */}
            {phase === "rec" || !micOn ? <AnBar an={micAn} off={micMuted} /> : <MicMeter obs deviceId={mic} gain={micVol} auto={micAuto} muted={micMuted} />}
            <ObsFader muted={micMuted} value={micVol} onMute={setMicMuted} onVolume={(v) => { setMicVol(v); if (v > 0) setMicMuted(false); }} />
            {micErr && !micMuted && (
              <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 6, background: "rgba(239,68,68,0.10)", border: `1px solid ${C.danger}`, fontSize: 13.5, lineHeight: 1.6 }}>
                {micErr === "denied" ? <>윈도우에서 <b>마이크 사용이 꺼져 있어요.</b> [설정] → [개인 정보 및 보안] → [마이크]에서 <b>“앱이 마이크에 액세스하도록 허용”</b>을 켜 주세요.</>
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
            <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
              <span style={{ ...label, flex: 1 }}>PC 소리 <span style={{ color: C.dim, fontWeight: 600 }}>· 컴퓨터 소리</span></span>
              <span style={{ fontSize: 12.5, color: C.sub, fontVariantNumeric: "tabular-nums" }}>{dbText(pcVol, pcMuted)}</span>
            </div>
            <div title={phase === "rec" ? "" : "PC 소리 막대는 녹화하는 동안 움직여요"}><AnBar an={pcAn} off={pcMuted} /></div>
            <ObsFader muted={pcMuted} value={pcVol} onMute={setPcMuted} onVolume={(v) => { setPcVol(v); if (v > 0) setPcMuted(false); }} />
            {phase !== "setup" && pcMuted !== false && <div style={{ fontSize: 12, color: C.dim, marginTop: 4 }}>녹화를 시작할 때 무음이었으면 녹화 중에 켤 수 없어요.</div>}
          </div>
          </>)}
          {/* 판서 · 저장 칸을 둘로 나눔 (2026-12-21 사장님) */}
          {mode !== "camera" && b.record.ink && dock("판서", <InkSettings key={inkVer} setup={phase === "setup"} noMain onPrefs={(p) => setInkOn(!!p.enabled)} />,
            // 판서 켜기·끄기 — 머리줄에서 (2026-12-21 사장님)
            <Toggle on={inkOn} onChange={(v) => { setInkOn(v); void b.record.ink?.("set-prefs", { enabled: v }); }} />)}
          {b.record.defaultDir && dock("저장", (
            <div>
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
          ))}
        </div></div>
        </div>
          {err && <div style={{ color: C.danger, fontSize: 14.5, lineHeight: 1.5 }}>{err}</div>}
          <Hint>[녹화 시작]을 누르면 3초 뒤 녹화돼요. 끝나면 [녹화 끝내기]를 누르세요. 바로 편집 화면으로 가요.</Hint>
      </div>
    </Modal>
  );
  // 녹화 중 녹화하기 창이 따로 떠 있으면 그 창에, 아니면 앱 안에
  // 녹화 창은 늘 어두운 화면 (2026-12-19 사장님)
  const dark = (n: React.ReactNode) => <div style={{ ...DARK_VARS, display: "contents" }}>{n}</div>;
  if (savingEl) return savingEl;
  return <>{miniView}{bigWin ? createPortal(dark(dialog), bigWin.root) : dark(dialog)}{sceneNewWin && (bigWin ? createPortal(dark(sceneNewWin), bigWin.root) : dark(sceneNewWin))}{ctxWin && (bigWin ? createPortal(dark(ctxWin), bigWin.root) : dark(ctxWin))}</>;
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
