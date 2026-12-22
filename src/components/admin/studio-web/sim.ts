"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 웹 내부·외부인테리어 견적 보고서 (2026-12-22 사장님: "작동이 되도록" — 앱 전용이던 예측 시뮬레이션을 웹에서도)
 *
 * 앱 studio/desktop/src/sim-writer.js 와 같은 일을 같은 모양(SimReport 의 bridge().sim)으로 한다.
 *  - 계산·질문(조건 목록 · 견적 · 설계 지시서 · 예측 그림 질문 · 보고서 글)은 서버 /api/studio/web 가 앱과 같은 확장 파일로
 *  - AI 는 회원 본인 계정 (질문 복사 → 옆 창 → 답·그림 복사). 서버 AI 안 씀
 *  - 저장은 이 브라우저(IndexedDB "works") — 사진은 긴 변 1600 webp 로 줄여 넣는다
 *  - 유료 확인·하루 한도는 앱과 같이 /api/studio/usage { kind: "simulation" }
 * 앱 쪽 이름(gongsilStudio)은 쓰지 않는다 — 쓰면 웹이 앱으로 오해된다
 */
import { webAsk, webAskImage } from "./ai-ask";
import { api, ensureStudioWebMember, getMember, newId, now, tx } from "./core";

type Kind = "interior" | "remodel";
type Photo = { id: string; src: string; on: boolean };
type SimRec = {
  key: string; memberId: string; type: "sim"; id: string; kind: Kind; createdAt: string; updatedAt?: string;
  photos: Photo[]; design: Record<string, any>; costBase: Record<string, number>;
  spec: any; result: any; after: string | null; beforeId: string | null; report?: any;
};
type ProjRec = {
  key: string; memberId: string; type: "simproj"; id: string; kind: Kind; createdAt: string; updatedAt?: string;
  site: { title: string; address: string; memo: string }; common: Record<string, any>; spaces: { key: string; name: string; simId: string }[]; report: any;
};

const subs = new Set<(t: string) => void>();
const say = (t: string) => subs.forEach((f) => f(t));
const kindOf = (k: string): Kind => (k === "remodel" ? "remodel" : "interior");
const simKey = (id: string) => `sim:${id}`;
const projKey = (id: string) => `simproj:${id}`;

async function load<T>(key: string): Promise<T | null> {
  await ensureStudioWebMember();
  const v = await tx<any>("readonly", (s) => s.get(key)).catch(() => null);
  return v && v.memberId === getMember() ? (v as T) : null;
}
async function put<T extends { key: string; memberId: string }>(rec: T): Promise<T> {
  await ensureStudioWebMember();
  const r = { ...rec, memberId: getMember(), updatedAt: now() };
  await tx("readwrite", (s) => s.put(r));
  return r;
}
async function readSim(id: string): Promise<SimRec> {
  const d = await load<SimRec>(simKey(id));
  if (!d) throw new Error("이 공간을 찾지 못했어요. 새로 만들어 주세요.");
  return d;
}
async function readProj(id: string): Promise<ProjRec> {
  const d = await load<ProjRec>(projKey(id));
  if (!d) throw new Error("보고서를 찾지 못했어요. 새로 만들어 주세요.");
  return d;
}

/* 사진 줄이기 — 긴 변 max, webp */
async function shrink(dataUrl: string, max = 1600): Promise<string> {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.naturalWidth * k);
    cv.height = Math.round(img.naturalHeight * k);
    cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/webp", 0.86);
  } catch {
    return dataUrl;
  }
}

/* 서버 계산 */
const optCache = new Map<string, Promise<any>>();
function options(kind: string) {
  const k = kindOf(kind);
  if (!optCache.has(k)) optCache.set(k, api("simOptions", { kind: k }).catch((e) => { optCache.delete(k); throw e; }));
  return optCache.get(k)!;
}
const costOf = async (d: SimRec) => (await api("simCost", { kind: d.kind, costBase: d.costBase, design: d.design })).cost;

/** 화면에 줄 모양 (앱 forWeb 과 같다) */
async function view(d: SimRec | null) {
  if (!d) return null;
  const r = d.result;
  const before = d.photos.find((p) => p.id === d.beforeId)?.src || null;
  return {
    id: d.id, kind: d.kind, createdAt: d.createdAt, vacancyId: null, vacancyTitle: "",
    photos: d.photos.map((p) => ({ id: p.id, src: "upload", on: p.on, thumb: p.src })),
    design: d.design, costBase: d.costBase, cost: await costOf(d),
    result: r ? { ...r, before, versions: (r.versions || []).map((v: any) => ({ ...v, image: d.after })) } : null,
    report: d.report || null,
    label: r ? `${r.title}${r.roomName ? ` · ${r.roomName}` : ""}` : `${d.kind === "interior" ? "인테리어" : "리모델링"} 시뮬레이션`,
  };
}

/* ── 공간 하나 (= 시뮬레이션 하나) ── */
async function create(kind: string) {
  const k = kindOf(kind);
  const o = await options(k);
  const id = `${k === "interior" ? "int" : "rem"}-${newId()}`;
  const d: SimRec = { key: simKey(id), memberId: getMember(), type: "sim", id, kind: k, createdAt: now(), photos: [], design: { ...o.defaults.design }, costBase: { ...o.defaults.costBase }, spec: null, result: null, after: null, beforeId: null };
  return put(d);
}
async function get(id: string) {
  try { return await view(await readSim(id)); } catch { return null; }
}
async function addPhotos({ id, dataUrls }: { id: string; dataUrls: string[] }) {
  const d = await readSim(id);
  for (const u of (dataUrls || []).slice(0, 10)) {
    d.photos.push({ id: newId(), src: await shrink(u), on: d.photos.filter((p) => p.on).length < 1 });
  }
  return view(await put(d));
}
async function update({ id, pick, design, costBase }: { id: string; pick?: string[]; design?: Record<string, unknown>; costBase?: Record<string, number> }) {
  const d = await readSim(id);
  if (Array.isArray(pick)) {
    const on = new Set(pick.slice(0, 1)); // 사진 한 장 = 공간 하나
    d.photos.forEach((p) => (p.on = on.has(p.id)));
  }
  const prevRoom = d.design.roomType;
  if (design && typeof design === "object") d.design = { ...d.design, ...design };
  // 공간 종류를 바꾸면 바닥 면적도 그 종류의 흔한 크기로 (거실 25 → 욕실 5m²) — 2026-12-22
  if (design && typeof design.roomType === "string" && design.roomType !== prevRoom && d.kind === "interior" && !costBase)
    d.costBase = { ...d.costBase, ...(await api("simCostBase", { kind: d.kind, roomType: design.roomType })).costBase };
  const o = await options(d.kind);
  for (const k of o.single || []) if (Array.isArray(d.design[k])) d.design[k] = d.design[k].slice(0, 1);
  if (costBase && typeof costBase === "object") d.costBase = { ...d.costBase, ...costBase };
  return view(await put(d));
}

/** 예측 — ① 설계 지시서(글) → ② 지금 사진을 붙여 예측 그림 → ③ 결과표 */
async function run(id: string) {
  const d = await readSim(id);
  const picked = d.photos.find((p) => p.on);
  if (!picked) throw new Error("사진을 1장 골라 주세요.");
  say("이용 권한을 확인하는 중…");
  const q = await fetch("/api/studio/usage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "simulation", vacancyId: id }) })
    .then((r) => r.json()).catch(() => null);
  if (!q || !q.success) throw new Error((q && q.error) || "이용 횟수를 확인하지 못했습니다.");

  say("① 설계 지시서를 요청하는 중…");
  const { prompt } = await api("simSpecPrompt", { kind: d.kind, design: d.design });
  const spec = await webAsk(prompt, "설계 지시서를 쓰고 있습니다", async (text) => {
    const x = await api("simParseSpec", { kind: d.kind, text });
    if (!x.ok) throw new Error(x.error);
    return x.spec;
  });
  d.spec = spec;
  await put(d);

  say("② 지금 모습 사진을 붙여 예측 이미지를 요청하는 중…");
  const ip = await api("simImagePrompt", { kind: d.kind, spec, aspectRatio: d.design.aspectRatio });
  const img = await webAskImage(ip.prompt, picked.src);

  say("③ 결과표를 만드는 중…");
  const { result } = await api("simResult", { kind: d.kind, design: d.design, spec, costBase: d.costBase });
  d.after = await shrink(img, 1600);
  d.beforeId = picked.id;
  d.result = result;
  return view(await put(d));
}

/** AI 예측 사진을 회원이 직접 넣기 (2026-12-22 사장님: "AI 예측 내가 첨부할 수 있게도") — 이용 횟수 안 씀 */
async function setAfter({ id, dataUrl }: { id: string; dataUrl: string }) {
  const d = await readSim(id);
  const picked = d.photos.find((p) => p.on);
  if (!picked) throw new Error("지금 모습 사진을 먼저 올려 주세요.");
  d.after = await shrink(dataUrl, 1600);
  d.beforeId = picked.id;
  if (!d.result) d.result = (await api("simResult", { kind: d.kind, design: d.design, spec: d.spec || {}, costBase: d.costBase })).result;
  return view(await put(d));
}

/** 보고서에 넣을 큰 그림 */
async function reportMedia(id: string) {
  const d = await readSim(id);
  if (!d.result) throw new Error("먼저 예측을 만들어 주세요.");
  const r = d.result;
  return {
    before: d.photos.find((p) => p.id === d.beforeId)?.src || null,
    after: (r.versions || []).map((v: any) => ({ index: v.index, diffKo: v.diffKo, image: d.after })),
    photos: d.photos.slice(0, 12).map((p) => ({ id: p.id, src: p.src })),
  };
}

/* ── 보고서 묶음 (공간 여러 개) ── */
async function projView(d: ProjRec) {
  const spaces = [];
  for (const sp of d.spaces || []) spaces.push({ ...sp, sim: await get(sp.simId) });
  const { key: _k, memberId: _m, type: _t, ...rest } = d; // eslint-disable-line @typescript-eslint/no-unused-vars
  return { ...rest, spaces };
}
async function projCreate(kind: string) {
  const id = `srp-${newId()}`;
  const d: ProjRec = { key: projKey(id), memberId: getMember(), type: "simproj", id, kind: kindOf(kind), createdAt: now(), site: { title: "", address: "", memo: "" }, common: {}, spaces: [], report: null };
  return projView(await put(d));
}
async function projGet(id: string) {
  try { return await projView(await readProj(id)); } catch { return null; }
}
async function projList(kind: string, limit = 12) {
  await ensureStudioWebMember();
  const all = await tx<any[]>("readonly", (s) => s.getAll()).catch(() => [] as any[]);
  return (all || [])
    .filter((x) => x && x.type === "simproj" && x.memberId === getMember() && x.kind === kindOf(kind))
    .map((x: ProjRec) => ({ id: x.id, createdAt: x.createdAt, title: x.site?.title || "제목 없는 보고서", spaces: (x.spaces || []).map((s) => s.name).join("·") }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, limit);
}
async function projSave({ id, site, common, spaces, report }: { id: string; site?: any; common?: any; spaces?: { key: string; name: string; simId: string }[]; report?: any }) {
  const d = await readProj(id);
  if (site && typeof site === "object") d.site = { ...d.site, ...site };
  if (common && typeof common === "object") d.common = { ...common };
  if (Array.isArray(spaces)) d.spaces = spaces.filter((x) => x && x.simId).map((x) => ({ key: String(x.key || newId()), name: String(x.name || "").slice(0, 30), simId: x.simId }));
  if (report && typeof report === "object") d.report = { ...report, savedAt: now() };
  return projView(await put(d));
}
async function projAddSpace({ id, name, roomType }: { id: string; name: string; roomType?: string }) {
  const d = await readProj(id);
  const s = await create(d.kind);
  const design = { ...(d.common || {}), ...(roomType ? { roomType } : {}) };
  const costBase = roomType && d.kind === "interior" ? (await api("simCostBase", { kind: d.kind, roomType })).costBase : undefined;
  await update({ id: s.id, design, ...(costBase ? { costBase } : {}) });
  d.spaces = [...(d.spaces || []), { key: newId(), name: String(name || "").slice(0, 30), simId: s.id }];
  return projView(await put(d));
}
/** [AI로 채우기] — 보고서 설명 글 (요약·콘셉트·견적 해설·맺음말). 숫자는 자료 그대로 */
async function projText(id: string) {
  const d = await readProj(id);
  const spaces = [];
  for (const sp of d.spaces || []) {
    const s = await load<SimRec>(simKey(sp.simId));
    const r = s && s.result;
    if (!r) continue;
    spaces.push({ name: sp.name || r.roomName || "", design: r.design, cost: r.cost, designSpec: (r.designSpec || []).map((x: any) => ({ label: x.label, value: String(x.value || "").slice(0, 160) })) });
  }
  if (!spaces.length) throw new Error("먼저 예측을 만들어 주세요.");
  const { prompt } = await api("simReportPrompt", { kind: d.kind, data: { title: d.site.title, location: d.site.address, memo: d.site.memo, spaces } });
  return webAsk(prompt, "보고서 글을 쓰고 있습니다", async (text) => {
    const x = await api("simReportParse", { text });
    if (!x.ok) throw new Error(x.error);
    return x.fields as Record<string, string>;
  });
}

/** SimReport 가 bridge().sim 으로 쓰는 것 — 앱과 같은 모양 */
export const webSimBridge = {
  sim: {
    options,
    get,
    addPhotos,
    update,
    run,
    setAfter,
    onProgress: (fn: (t: string) => void) => { subs.add(fn); return () => { subs.delete(fn); }; },
    reportMedia,
    projCreate,
    projGet,
    projList,
    projSave,
    projAddSpace,
    projText,
  },
};
