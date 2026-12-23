"use client";
/**
 * 공실 영상 (틀형, 2026-12-19 사장님 회의) — ① 공실·사진 → ② 장면 → ③ 만들기 → ④ 편집 · ⑤ SNS(녹화형과 같이)
 * 우리가 만든 틀(tpl/)에 공실 정보·사진을 채워 회원 PC 에서 MP4. AI 없이도 된다 (사진 분류·장면 글 AI 는 다음 판, 회원 본인 키로만).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { getFile, pcStore, putFile, delFile, type Project } from "../projects";
import { bodyOf, buildScenes, secOf } from "../tpl/index";
import { drawAt, fontsReady, loadFx, loadMedia, renderMp4, stopFx, stopMedia, syncMedia, timeline, totalOf, type FxMap } from "../tpl/render";
import { W, H, type ListingData, type MediaMap, type TplScene } from "../tpl/types";
import { T, btn, field } from "./theme";
import { openLogin, useMember } from "../member";
import { listMyStudioVacancies } from "@/app/actions/studio";
import { getMyListingForVideo } from "@/app/actions/studioMember";

type P = { p: Project; set: (fn: (p: Project) => Project) => void; go: (n: number) => void };

const photosOf = (p: Project) => {
  const ord = p.listing?.order || [];
  const at = (n: number) => { const i = ord.indexOf(n); return i < 0 ? 1e6 + n : i; };
  return p.files.filter((f) => (f.kind === "image" || f.kind === "video") && f.slot !== p.listing?.logo).sort((a, b) => at(a.slot) - at(b.slot));
};
const nextSlot = (p: Project, used: Set<number>) => { let n = 1; while (used.has(n) || p.files.some((f) => f.slot === n)) n++; return n; };

/** 동영상 길이(초) 읽기 */
const videoDur = (f: Blob) => new Promise<number>((res) => {
  const v = document.createElement("video"), u = URL.createObjectURL(f);
  v.preload = "metadata";
  v.onloadedmetadata = () => { res(isFinite(v.duration) ? v.duration : 0); URL.revokeObjectURL(u); };
  v.onerror = () => { res(0); URL.revokeObjectURL(u); };
  v.src = u;
});
/** 작은 미리보기 — 동영상이면 첫 장면 + ▶ 표시 */
function Thumb({ url, video, style }: { url?: string; video?: boolean; style: React.CSSProperties }) {
  if (!url) return <div style={{ ...style, background: T.hover }} />;
  return (
    <div style={{ ...style, position: "relative", overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {video ? <video src={url} muted preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      {video && <span style={{ position: "absolute", right: 5, bottom: 5, padding: "1px 6px", borderRadius: 5, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 11 }}>▶ 동영상</span>}
    </div>
  );
}

/** 자료 번호 → 미리보기 주소 */
function useThumbs(p: Project) {
  const [urls, setUrls] = useState<Record<number, string>>({});
  const key = p.files.map((f) => `${f.slot}:${f.name}`).join("|");
  useEffect(() => {
    const made: Record<number, string> = {};
    let live = true;
    void Promise.all(p.files.map(async (f) => { const b = await getFile(p.id, f.slot).catch(() => null); if (b) made[f.slot] = URL.createObjectURL(b); })).then(() => { if (live) setUrls(made); });
    return () => { live = false; Object.values(made).forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, key]);
  return urls;
}

const label: React.CSSProperties = { fontSize: 13, color: T.sub, marginBottom: 6, display: "block" };
const card: React.CSSProperties = { border: `1px solid ${T.line}`, borderRadius: 16, background: T.card, padding: 20 };

/* ① 공실·사진 */
/** [내 공실 불러오기] (2026-12-19 사장님) — 로그인한 회원의 광고 중 공실을 골라 정보·사진을 채운다.
 *  고르면 칸·사진을 그 공실 것으로 바꾼다(로고만 남김). 없는 값은 빈칸 그대로 — 지어낸 값 넣지 않음. */
type Vac = { id: string; vacancy_no: number; building_name: string | null; trade_type: string | null; property_type: string | null; address: string; photo: string | null; photoCount: number };
function MyVacancy({ p, set }: Pick<P, "p" | "set">) {
  const m = useMember();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Vac[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    if (!open || !m || list) return;
    listMyStudioVacancies().then((r) => { if (r.success) setList(r.data as Vac[]); else { setList([]); setErr(r.error); } }).catch((e) => { setList([]); setErr(String(e?.message || e)); });
  }, [open, m, list]);
  const pick = async (v: Vac) => {
    const old = photosOf(p);
    if (old.length && !window.confirm(`지금 넣은 사진·동영상 ${old.length}개와 적은 칸을 빼고 ${v.vacancy_no}번 공실 것으로 바꿀까요?`)) return;
    setErr(""); setBusy(`${v.vacancy_no}번 공실 정보를 읽는 중…`);
    try {
      const r = await getMyListingForVideo(v.id);
      if (!r.success) throw new Error(r.error);
      const { listing, photos, no } = r.data;
      const used = new Set<number>();
      const add: Project["files"] = [];
      for (let i = 0; i < photos.length; i++) {
        setBusy(`사진 받는 중… ${i + 1} / ${photos.length}`);
        const blob = await fetchImg(photos[i]);
        if (!blob) continue;
        const slot = nextSlot(p, used);
        used.add(slot);
        const ext = /png/.test(blob.type) ? "png" : /webp/.test(blob.type) ? "webp" : "jpg";
        const name = await putFile(p.id, slot, new File([blob], `공실${no}_${String(i + 1).padStart(2, "0")}.${ext}`, { type: blob.type || "image/jpeg" })).catch(() => "");
        if (name) add.push({ slot, name, kind: "image" });
      }
      const gone = new Set(old.map((f) => f.slot));
      old.forEach((f) => void delFile(p.id, f.slot).catch(() => {}));
      set((o) => {
        const keep = o.listing?.logo;
        return {
          ...o,
          title: listing.title || o.title,
          listing: { ...listing, ...(keep ? { logo: keep } : {}), vacancyId: v.id },
          files: [...o.files.filter((f) => !gone.has(f.slot)), ...add].sort((a, b) => a.slot - b.slot),
          tplScenes: undefined,
        };
      });
      if (photos.length && !add.length) setErr("사진을 받지 못했어요. 인터넷 연결을 확인해 주세요.");
      setOpen(false);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy("");
  };
  const from = (p.listing as { vacancyId?: string } | undefined)?.vacancyId;
  return (
    <div style={{ ...card, padding: "14px 18px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ flex: 1, fontSize: 14.5, color: T.sub }}>
          {from ? "내 공실에서 불러왔어요. 칸은 고쳐 써도 돼요." : "등록한 내 공실을 고르면 정보와 사진이 저절로 들어와요."}
        </span>
        {m === null
          ? <button type="button" style={btn(true)} onClick={openLogin}>로그인하고 불러오기</button>
          : <button type="button" style={btn(!open)} disabled={!m || !!busy} onClick={() => setOpen(!open)}>{open ? "닫기" : "내 공실 불러오기"}</button>}
      </div>
      {busy && <div style={{ marginTop: 10, fontSize: 14, color: T.accent }}>{busy}</div>}
      {err && <div style={{ marginTop: 10, fontSize: 13.5, color: T.danger }}>{err}</div>}
      {open && m && !busy && (
        <div style={{ marginTop: 12, maxHeight: 360, overflowY: "auto", border: `1px solid ${T.line}`, borderRadius: 12 }}>
          {list === null ? <div style={{ padding: 16, fontSize: 14, color: T.sub }}>내 공실을 읽는 중…</div>
            : !list.length ? <div style={{ padding: 16, fontSize: 14, color: T.sub }}>광고 중인 공실이 없어요. 공실뉴스 [공실관리]에서 먼저 등록해 주세요.</div>
            : list.map((v, i) => (
              <button key={v.id} type="button" onClick={() => void pick(v)}
                style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "10px 12px", border: 0, borderTop: i ? `1px solid ${T.line}` : 0, background: "transparent", cursor: "pointer", textAlign: "left", fontFamily: T.sans, color: T.text }}
                onMouseEnter={(e) => { e.currentTarget.style.background = T.hover; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {v.photo ? <img src={v.photo} alt="" style={{ width: 72, height: 54, objectFit: "cover", borderRadius: 8, flexShrink: 0, background: T.hover }} />
                  : <span style={{ width: 72, height: 54, borderRadius: 8, background: T.hover, flexShrink: 0 }} />}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14.5, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    [{v.trade_type || "-"}] {v.building_name || v.property_type || "공실"}
                  </span>
                  <span style={{ display: "block", fontSize: 13, color: T.sub }}>{v.address} · {v.vacancy_no}번 · 사진 {v.photoCount}장</span>
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
/** 공실 사진 받기 — 바로 안 되면(교차 출처) 우리 서버를 거쳐서 */
async function fetchImg(url: string): Promise<Blob | null> {
  for (const u of [url, `/api/proxy-image?url=${encodeURIComponent(url)}`]) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const b = await r.blob();
      if (b.type.startsWith("image/") || b.size > 1000) return b;
    } catch { /* 다음 방법 */ }
  }
  return null;
}

export function ListingInfo({ p, set, go, back }: P & { back?: () => void }) {
  const d = p.listing || {};
  const thumbs = useThumbs(p);
  const photoIn = useRef<HTMLInputElement | null>(null);
  const logoIn = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const put = (k: keyof ListingData, v: string) => set((o) => ({ ...o, listing: { ...(o.listing || {}), [k]: v }, ...(k === "title" ? { title: v } : {}) }));
  const add = async (list: FileList | null, logo = false) => {
    if (!list?.length) return;
    setBusy(true);
    const used = new Set<number>();
    const add: Project["files"] = [];
    for (const f of Array.from(list)) {
      const video = !logo && f.type.startsWith("video/");
      if (!f.type.startsWith("image/") && !video) continue;
      const slot = nextSlot(p, used);
      used.add(slot);
      const dur = video ? await videoDur(f) : 0;
      const name = await putFile(p.id, slot, f).catch(() => "");
      if (name) add.push(video ? { slot, name, kind: "video", dur } : { slot, name, kind: "image" });
      if (logo) break;
    }
    set((o) => ({
      ...o,
      files: [...o.files, ...add].sort((a, b) => a.slot - b.slot),
      ...(logo && add[0] ? { listing: { ...(o.listing || {}), logo: add[0].slot } } : {}),
      tplScenes: undefined, // 사진이 바뀌면 ② 장면을 새로 짠다
    }));
    setBusy(false);
  };
  const remove = (slot: number) => {
    void delFile(p.id, slot).catch(() => {});
    set((o) => ({ ...o, files: o.files.filter((f) => f.slot !== slot), listing: o.listing?.logo === slot ? { ...o.listing, logo: undefined } : o.listing, tplScenes: undefined }));
  };
  const move = (slot: number, dir: -1 | 1) => set((o) => {
    // 사진 순서는 listing.order 에 (자료 번호·파일은 그대로)
    const ord = photosOf(o).map((f) => f.slot), i = ord.indexOf(slot), j = i + dir;
    if (i < 0 || j < 0 || j >= ord.length) return o;
    [ord[i], ord[j]] = [ord[j], ord[i]];
    return { ...o, listing: { ...(o.listing || {}), order: ord }, tplScenes: undefined };
  });
  const photos = photosOf(p);
  const inp = (k: keyof ListingData, ph: string, w?: number) => (
    <input value={(d[k] as string) || ""} onChange={(e) => put(k, e.target.value)} placeholder={ph} style={{ ...field, ...(w ? { width: w } : {}) }} />
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ fontFamily: T.serif, fontSize: 26 }}>공실 정보와 사진·동영상을 넣어 주세요</div>
      <MyVacancy p={p} set={set} />
      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 600, flex: 1 }}>사진 · 동영상 <span style={{ color: T.sub, fontWeight: 400, fontSize: 14 }}>· 첫 번째가 표지예요 ({photos.length}개)</span></span>
          <button type="button" style={btn(true)} disabled={busy} onClick={() => photoIn.current?.click()}>{busy ? "넣는 중…" : "＋ 사진·동영상 넣기"}</button>
          <input ref={photoIn} type="file" accept="image/*,video/*" multiple style={{ display: "none" }} onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </div>
        {photos.length === 0 ? (
          <div onClick={() => photoIn.current?.click()} style={{ border: `1.5px dashed ${T.line}`, borderRadius: 12, padding: 36, textAlign: "center", color: T.sub, cursor: "pointer" }}>사진·동영상을 여러 개 골라 넣으세요 — 거실·주방·방·욕실·건물 외관 (동영상은 소리 없이 들어가요)</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
            {photos.map((f, i) => (
              <div key={f.slot} style={{ position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${i === 0 ? T.accent : T.line}`, background: T.hover }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <Thumb url={thumbs[f.slot]} video={f.kind === "video"} style={{ width: "100%", aspectRatio: "4 / 3" }} />
                {i === 0 && <span style={{ position: "absolute", left: 6, top: 6, fontSize: 11.5, padding: "2px 8px", borderRadius: 999, background: T.accent, color: "#fff" }}>표지</span>}
                <div style={{ display: "flex", gap: 2, padding: 4, background: T.card }}>
                  <button type="button" title="앞으로" disabled={i === 0} onClick={() => move(f.slot, -1)} style={mini}>‹</button>
                  <button type="button" title="뒤로" disabled={i === photos.length - 1} onClick={() => move(f.slot, 1)} style={mini}>›</button>
                  <span style={{ flex: 1 }} />
                  <button type="button" title="빼기" onClick={() => remove(f.slot)} style={{ ...mini, color: T.danger }}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ ...card, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={{ gridColumn: "1 / -1" }}><span style={label}>영상 제목</span>{inp("title", "예: 논현동 역세권 원룸")}</div>
        <div><span style={label}>거래</span>
          <select value={d.deal || ""} onChange={(e) => put("deal", e.target.value)} style={field}>
            <option value="">고르기</option>{["매매", "전세", "월세", "단기"].map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        <div><span style={label}>가격</span>{inp("price", "예: 1,000 / 65")}</div>
        <div><span style={label}>위치 (동까지)</span>{inp("address", "예: 서울 강남구 논현동")}</div>
        <div><span style={label}>전용면적 (㎡)</span>{inp("area", "예: 23.1")}</div>
        <div><span style={label}>층</span>{inp("floor", "예: 3층 / 5층")}</div>
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1 }}><span style={label}>방</span>{inp("rooms", "1")}</div>
          <div style={{ flex: 1 }}><span style={label}>욕실</span>{inp("baths", "1")}</div>
        </div>
        <div style={{ gridColumn: "1 / -1" }}><span style={label}>짧은 소개 (두세 줄)</span>
          <textarea value={d.desc || ""} onChange={(e) => put("desc", e.target.value)} rows={3} placeholder="예: 역까지 걸어서 5분, 남향이라 낮에 밝아요." style={{ ...field, resize: "vertical", lineHeight: 1.6 }} />
        </div>
        <div><span style={label}>사무소 이름</span>{inp("office", "끝 화면에 나와요")}</div>
        <div><span style={label}>연락처</span>{inp("phone", "예: 02-000-0000")}</div>
        <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ ...label, margin: 0 }}>로고 그림</span>
          {d.logo && thumbs[d.logo] ? <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbs[d.logo]} alt="" style={{ height: 40, maxWidth: 160, objectFit: "contain", border: `1px solid ${T.line}`, borderRadius: 6, background: "#fff" }} />
            <button type="button" style={{ ...btn(), padding: "5px 12px", fontSize: 13 }} onClick={() => remove(d.logo!)}>빼기</button>
          </> : <button type="button" style={{ ...btn(), padding: "5px 12px", fontSize: 13 }} onClick={() => logoIn.current?.click()}>로고 넣기</button>}
          <span style={{ fontSize: 12.5, color: T.dim }}>없으면 사무소 이름 글자로 나와요</span>
          <input ref={logoIn} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { void add(e.target.files, true); e.target.value = ""; }} />
        </div>
        <div style={{ gridColumn: "1 / -1", fontSize: 12.5, color: T.dim }}>비운 칸은 영상에서 그 줄이 빠져요. 면적은 ㎡로만 적어 주세요.</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        {back ? <button type="button" style={btn()} onClick={back}>← 틀 고르기</button> : <span />}
        <button type="button" style={btn(true)} disabled={!photos.length} onClick={() => go(2)}>② 장면으로 →</button>
      </div>
    </div>
  );
}
const mini: React.CSSProperties = { width: 26, height: 24, border: 0, borderRadius: 5, background: "transparent", color: T.sub, cursor: "pointer", fontSize: 15, lineHeight: 1 };

/** 장면이 없으면 사진·정보로 새로 짠다 */
const scenesNow = (p: Project): TplScene[] => p.tplScenes?.length ? p.tplScenes : buildScenes(photosOf(p), p.listing || {});

/* ② 장면 — 장면 글 고치기 · 순서 · 길이 (틀은 앞 페이지에서 고름) */
export function ListingScenes({ p, set, go }: P) {
  const thumbs = useThumbs(p);
  const pk = p.tplPick || {};
  const scenes = scenesNow(p);
  useEffect(() => { if (!p.tplScenes?.length && scenes.length) set((o) => ({ ...o, tplScenes: scenes })); /* 처음 한 번 저장 */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const edit = (id: string, patch: Partial<TplScene>) => set((o) => ({ ...o, tplScenes: scenesNow(o).map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const move = (i: number, dir: -1 | 1) => set((o) => {
    const sc = [...scenesNow(o)], j = i + dir;
    if (j < 0 || j >= sc.length) return o;
    [sc[i], sc[j]] = [sc[j], sc[i]];
    return { ...o, tplScenes: sc };
  });
  const drop = (id: string) => set((o) => ({ ...o, tplScenes: scenesNow(o).filter((x) => x.id !== id) }));
  const body = bodyOf(pk.body);
  const isVid = (n?: number) => n !== undefined && p.files.some((f) => f.slot === n && f.kind === "video");
  const KIND: Record<string, string> = { cover: "표지", info: "매물 정보", photo: "사진", gallery: "가격", end: "끝 · 연락처" };
  const PH: Record<string, [string, string]> = {
    cover: ["제목 (비우면 영상 제목)", "아래 줄 (비우면 위치·가격)"],
    info: ["매물 정보", "소개 (비우면 ① 짧은 소개)"],
    photo: ["이름 (예: 거실) — 비우면 카드 없이", "한 줄 설명 (선택)"],
    gallery: ["가격", "한 줄 설명 (선택)"],
    end: ["사무소 이름 (비우면 ①의 사무소 이름)", "윗줄 (비우면 상담 · 방문 예약)"],
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ fontFamily: T.serif, fontSize: 26 }}>장면 글을 다듬어요</div>
      <div style={{ fontSize: 14, color: T.sub, marginTop: -8 }}>틀: {body.name}</div>
      <div style={{ ...card, padding: 8 }}>
        {scenes.map((s, i) => (
          <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: 10, borderTop: i ? `1px solid ${T.line}` : 0 }}>
            <span style={{ width: 22, fontSize: 13, color: T.dim, textAlign: "right" }}>{i + 1}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <Thumb url={s.media !== undefined ? thumbs[s.media] : undefined} video={isVid(s.media)} style={{ width: 96, height: 64, borderRadius: 8, flexShrink: 0 }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.media2 !== undefined && thumbs[s.media2] && <Thumb url={thumbs[s.media2]} video={isVid(s.media2)} style={{ width: 64, height: 64, borderRadius: 8, flexShrink: 0, marginLeft: -6 }} />}
            <span style={{ width: 70, fontSize: 13, color: T.sub, flexShrink: 0 }}>{s.kind === "photo" && isVid(s.media) ? "동영상" : KIND[s.kind]}</span>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
              <input value={s.head || ""} onChange={(e) => edit(s.id, { head: e.target.value })} placeholder={PH[s.kind]?.[0]} style={{ ...field, padding: "6px 10px", fontSize: 14 }} />
              <input value={s.line || ""} onChange={(e) => edit(s.id, { line: e.target.value })} placeholder={PH[s.kind]?.[1]} style={{ ...field, padding: "6px 10px", fontSize: 13.5 }} />
            </div>
            <input type="number" min={1.5} max={15} step={0.5} value={secOf(body, s)} title="초" onChange={(e) => edit(s.id, { sec: Number(e.target.value) || undefined })} style={{ ...field, width: 70, padding: "6px 8px", fontSize: 13.5 }} />
            <span style={{ fontSize: 12.5, color: T.dim }}>초</span>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <button type="button" style={mini} disabled={i === 0} onClick={() => move(i, -1)} title="위로">▲</button>
              <button type="button" style={mini} disabled={i === scenes.length - 1} onClick={() => move(i, 1)} title="아래로">▼</button>
            </div>
            <button type="button" style={{ ...mini, color: T.danger }} onClick={() => drop(s.id)} title="이 장면 빼기">✕</button>
          </div>
        ))}
        {!scenes.length && <div style={{ padding: 20, color: T.sub, textAlign: "center" }}>① 에서 사진·동영상을 넣어 주세요.</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button type="button" style={btn()} onClick={() => { if (window.confirm("사진·정보로 장면을 새로 짤까요? 고친 글은 지워져요.")) set((o) => ({ ...o, tplScenes: buildScenes(photosOf(o), o.listing || {}) })); }}>장면 새로 짜기</button>
        <span style={{ fontSize: 12.5, color: T.dim }}>AI로 사진 나누기·글 쓰기는 다음 판에서 (회원 본인 AI로)</span>
        <div style={{ flex: 1 }} />
        <button type="button" style={btn()} onClick={() => go(1)}>← ①</button>
        <button type="button" style={btn(true)} disabled={!scenes.length} onClick={() => go(3)}>③ 만들기로 →</button>
      </div>
    </div>
  );
}

const ymd = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/* ③ 만들기 — 미리보기 · MP4 */
export function ListingMake({ p, set, go }: P) {
  const pk = p.tplPick || {};
  const data = p.listing || {};
  const tl = useMemo(() => timeline(scenesNow(p), pk), [p.tplScenes, p.tplPick, p.files]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = totalOf(tl);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const [imgs, setImgs] = useState<MediaMap | null>(null);
  const [fx, setFx] = useState<FxMap | null>(null);
  const [t, setT] = useState(0);
  const [play, setPlay] = useState(false);
  const [prog, setProg] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const stop = useRef(false);
  const tRef = useRef(0);
  tRef.current = t;
  const playRef = useRef(false);
  playRef.current = play;
  const busyRef = useRef(false);
  busyRef.current = prog !== null;
  // 장면에 쓰인 사진·동영상 읽기 (글만 고칠 때는 다시 읽지 않게 자료 번호 목록으로)
  const slotKey = Array.from(new Set([...tl.flatMap((r) => [r.scene.media, r.scene.media2]), ...p.files.filter((f) => f.slot !== data.logo).map((f) => f.slot), data.logo].filter((x): x is number => typeof x === "number"))).join(",");
  useEffect(() => {
    let live = true, got: MediaMap | null = null;
    const items = slotKey ? slotKey.split(",").map(Number).map((slot) => ({ slot, kind: p.files.find((f) => f.slot === slot)?.kind })) : [];
    void fontsReady().then(() => loadMedia(items, (n) => getFile(p.id, n))).then((m) => { got = m; if (live) setImgs(m); else stopMedia(m); });
    return () => { live = false; stopMedia(got); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, slotKey]);
  // 효과 영상 (금가루 등) — 미리보기에선 계속 돈다
  useEffect(() => {
    let live = true, got: FxMap | null = null;
    void loadFx(pk, true).then((m) => { got = m; if (live) setFx(m); else stopFx(m); });
    return () => { live = false; stopFx(got); };
  }, [pk.body]); // eslint-disable-line react-hooks/exhaustive-deps
  // 그리기 — 효과 영상이 움직이니 멈춰 있어도 계속 다시 그린다
  useEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g || !imgs) return;
    let raf = 0;
    const loop = () => {
      if (!busyRef.current) syncMedia(imgs, tl, tRef.current, playRef.current); // 동영상을 지금 시각에 맞춤 (MP4 만드는 중엔 손대지 않음)
      drawAt(g, tl, tRef.current, data, pk, imgs, fx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }); // 매번 (t·글이 바뀔 때마다)
  // 재생
  useEffect(() => {
    if (!play) return;
    let raf = 0, last = performance.now();
    const step = (now: number) => {
      setT((x) => { const n = x + (now - last) / 1000; if (n >= total) { setPlay(false); return total; } return n; });
      last = now;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [play, total]);
  const make = async () => {
    if (!imgs) return;
    setMsg("");
    setPlay(false);
    stop.current = false;
    setProg(0);
    try {
      const blob = await renderMp4(tl, data, pk, imgs, setProg, () => stop.current);
      const name = `${ymd()} ${(p.title || data.title || "공실 영상").replace(/[\\/:*?"<>|]/g, " ").trim()}.mp4`;
      const st = pcStore();
      if (st && p.dir) {
        const saved = await st.putFile(p.id, name, new Uint8Array(await blob.arrayBuffer()));
        set((o) => ({ ...o, made: saved || name, done: Array.from(new Set([...o.done, 3])) }));
        setMsg(`프로젝트 폴더에 저장했어요 — ${saved || name}`);
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        set((o) => ({ ...o, made: name, done: Array.from(new Set([...o.done, 3])) }));
        setMsg(`내려받았어요 — ${name}`);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setProg(null);
    }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontFamily: T.serif, fontSize: 26 }}>미리 보고 영상으로 만들어요</div>
      <div style={{ borderRadius: 14, overflow: "hidden", background: "#000", border: `1px solid ${T.line}` }}>
        <canvas ref={cv} width={W} height={H} style={{ width: "100%", aspectRatio: "16 / 9", display: "block" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button type="button" style={btn()} disabled={!imgs || prog !== null} onClick={() => { if (t >= total) setT(0); setPlay(!play); }}>{play ? "❚❚ 멈춤" : "▶ 재생"}</button>
        <input type="range" min={0} max={total} step={0.01} value={t} onChange={(e) => { setPlay(false); setT(Number(e.target.value)); }} style={{ flex: 1, accentColor: T.accent }} />
        <span style={{ fontSize: 13.5, color: T.sub, fontVariantNumeric: "tabular-nums", width: 90, textAlign: "right" }}>{fmt(t)} / {fmt(total)}</span>
      </div>
      <div style={{ ...card, display: "flex", alignItems: "center", gap: 12 }}>
        {prog !== null ? <>
          <div style={{ flex: 1, height: 8, borderRadius: 4, background: T.hover, overflow: "hidden" }}><div style={{ width: `${Math.round(prog * 100)}%`, height: "100%", background: T.accent }} /></div>
          <span style={{ fontSize: 13.5, color: T.sub, width: 44 }}>{Math.round(prog * 100)}%</span>
          <button type="button" style={btn()} onClick={() => (stop.current = true)}>그만</button>
        </> : <>
          <span style={{ flex: 1, fontSize: 14, color: msg ? T.text : T.sub }}>{msg || `1920×1080 · ${fmt(total)} · 소리 없음 (배경 음악은 다음 판)`}</span>
          {p.made && pcStore() && p.dir && <button type="button" style={btn()} onClick={() => void pcStore()?.open(p.id)}>📁 폴더 열기</button>}
          <button type="button" style={btn(true)} disabled={!imgs || !tl.length} onClick={() => void make()}>MP4 만들기</button>
        </>}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <button type="button" style={btn()} onClick={() => go(2)}>← ② 장면</button>
        <button type="button" style={btn(true)} onClick={() => go(4)}>④ 편집 →</button>
      </div>
    </div>
  );
}
