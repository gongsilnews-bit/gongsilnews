"use client";
/**
 * 음악만들기 — 공실뉴스 서버가 작곡 (2026-12-26 사장님 "우리 서버에서 제공하고"), 곡은 내 PC 에 남는다.
 *  서버: 루트 src/app/api/studio/music/route.ts (포인트) · 저장: desktop/src/songs.js (앱) / IndexedDB (브라우저)
 */
import { createClient } from "@/utils/supabase/client";
import { refreshMember } from "./member";

export type SongAsk = { mode: "song" | "inst"; idea: string; lyrics: string; styles: string[]; voice: string; seconds: number; title: string };
export type Song = { id: string; file?: string; url: string; title: string; at: number; lyrics?: string; mode?: string; styles?: string[]; mime?: string; ask?: SongAsk };
type Meta = Omit<Song, "id" | "url" | "file">;

const API = process.env.NODE_ENV === "development" ? "http://localhost:3000/api/studio/music" : "https://www.gongsilnews.com/api/studio/music";
type Bridge = { list: () => Promise<Song[]>; save: (b: Uint8Array, m: Meta) => Promise<Song>; trash: (f: string) => Promise<boolean>; show: (f: string) => Promise<boolean> };
export const pc = (): Bridge | null => (typeof window === "undefined" ? null : (window as unknown as { gongsilStudio?: { songs?: Bridge } }).gongsilStudio?.songs || null);

async function head() {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw new Error("로그인이 필요해요.");
  return { Authorization: `Bearer ${data.session.access_token}` };
}

const NET = "공실뉴스 서버에 연결되지 않아요. 잠시 뒤 다시 해 주세요.";
const ask1 = (init: RequestInit) => fetch(API, init).catch(() => { throw new Error(NET); });

export async function musicInfo(): Promise<{ ready: boolean; rate: number; balance: number }> {
  const r = await ask1({ headers: await head() });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.success) throw new Error(j?.error || NET);
  return j;
}

/** 한 곡 만들기 → 저장까지 */
export async function makeSong(ask: SongAsk, batch: string): Promise<Song> {
  const r = await ask1({ method: "POST", headers: { ...(await head()), "Content-Type": "application/json" }, body: JSON.stringify({ ...ask, batch }) });
  if (!r.ok) {
    const j = await r.json().catch(() => null);
    throw new Error(j?.error || "곡을 만들지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
  const all = new Uint8Array(await r.arrayBuffer());
  const cutAt = all.indexOf(10);
  if (cutAt < 0) throw new Error("곡을 끝까지 받지 못했어요.");
  const info = JSON.parse(new TextDecoder().decode(all.subarray(0, cutAt))) as { lyrics: string; mime: string };
  const meta: Meta = { title: ask.title.trim() || ask.idea.trim().slice(0, 24) || ask.styles.join(" · ") || "내 음악", at: Date.now(), lyrics: info.lyrics, mode: ask.mode, styles: ask.styles, mime: info.mime, ask };
  const song = await keep(all.slice(cutAt + 1), meta);
  void refreshMember();
  return song;
}

/* ── 저장: 앱은 폴더, 브라우저는 이 브라우저 안 ── */
const idb = () => new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open("ns-songs", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("s", { keyPath: "id" });
  q.onsuccess = () => ok(q.result);
  q.onerror = () => no(q.error);
});
async function tx<R>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  const d = await idb();
  return new Promise<R>((ok, no) => { const q = f(d.transaction("s", mode).objectStore("s")); q.onsuccess = () => { ok(q.result); d.close(); }; q.onerror = () => { no(q.error); d.close(); }; });
}
type Kept = Meta & { id: string; blob: Blob };
const openKept = ({ blob, ...m }: Kept): Song => ({ ...m, url: URL.createObjectURL(blob) });

async function keep(bytes: Uint8Array<ArrayBuffer>, meta: Meta): Promise<Song> {
  const b = pc();
  if (b) return b.save(bytes, meta);
  const row: Kept = { ...meta, id: crypto.randomUUID(), blob: new Blob([bytes], { type: meta.mime || "audio/mpeg" }) };
  await tx("readwrite", (s) => s.put(row));
  return openKept(row);
}
export async function songList(): Promise<Song[]> {
  const b = pc();
  if (b) return b.list();
  return ((await tx("readonly", (s) => s.getAll())) as Kept[]).sort((a, c) => c.at - a.at).map(openKept);
}
export async function songDelete(s: Song) {
  const b = pc();
  if (b && s.file) return void (await b.trash(s.file));
  await tx("readwrite", (x) => x.delete(s.id));
  URL.revokeObjectURL(s.url);
}
