"use server";

import fs from "fs/promises";
import path from "path";
import { createClient as createAdminSupabase } from "@supabase/supabase-js";
import { createClient as createCookieSupabase } from "@/utils/supabase/server";
import { parseRecipe, type Recipe } from "@/studio/recipe";

/**
 * 공실뉴스 지침서 (MD) — 최고관리자가 넣고 모든 회원이 같이 쓴다 (2026-12-22 사장님 "공통적인 최고관리자가 넣는 MD와 사용자가 넣는 MD")
 *  공실뉴스 저장소(Supabase Storage) studio-guides/guides.json 한 파일: { next: 다음 번호, list: MD[] }
 *  서버에 아직 없으면 앱에 든 studio/recipes/*.md 를 순서대로 1, 2, 3… 번호를 붙여 보여 주고, 최고관리자가 처음 저장할 때 서버에 올린다.
 *  번호는 한 번 붙으면 바뀌지 않고, 지운 번호는 다시 쓰지 않는다 (next 는 줄지 않음).
 */
const BUCKET = "studio-guides";
const FILE = "guides.json";
type Store = { next: number; list: string[] };

const admin = () =>
  createAdminSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

async function isAdmin() {
  const cookie = await createCookieSupabase();
  const { data: { user } } = await cookie.auth.getUser();
  if (!user) return false;
  const { data } = await admin().from("members").select("role").eq("id", user.id).maybeSingle();
  const r = String(data?.role || "").toUpperCase();
  return r === "ADMIN" || r === "SUPER_ADMIN" || r === "SUPERADMIN" || data?.role === "최고관리자";
}

/** 앱에 든 기본 지침서 — 순서대로 번호 */
async function seed(): Promise<Store> {
  const dir = path.join(process.cwd(), "recipes");
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((n) => n.endsWith(".md") && n.toLowerCase() !== "readme.md");
  const rs: Recipe[] = [];
  for (const n of names) {
    const r = parseRecipe(await fs.readFile(path.join(dir, n), "utf8"), n);
    if (r) rs.push(r);
  }
  rs.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "ko"));
  const list = rs.map((r, i) => withNo(r.md, String(i + 1)));
  return { next: rs.length + 1, list };
}
/** MD 맨 위 칸의 no 를 바꾸거나 넣는다 */
function withNo(md: string, no: string) {
  const s = md.replace(/\r/g, "");
  const head = /^---\s*\n([\s\S]*?)\n---/.exec(s);
  if (!head) return s;
  const lines = head[1].split("\n").filter((l) => !/^no\s*:/.test(l));
  return `---\nno: ${no}\n${lines.join("\n")}\n---${s.slice(head[0].length)}`;
}

async function load(): Promise<{ store: Store; saved: boolean }> {
  const { data } = await admin().storage.from(BUCKET).download(FILE);
  if (data) {
    try {
      const j = JSON.parse(await data.text()) as Store;
      if (Array.isArray(j.list)) return { store: { next: Number(j.next) || j.list.length + 1, list: j.list.map(String) }, saved: true };
    } catch {}
  }
  return { store: await seed(), saved: false };
}
async function put(store: Store) {
  const sb = admin();
  await sb.storage.createBucket(BUCKET, { public: false }).catch(() => {}); // 이미 있으면 그대로
  const body = new Blob([JSON.stringify(store)], { type: "application/json" });
  const { error } = await sb.storage.from(BUCKET).upload(FILE, body, { upsert: true, contentType: "application/json" });
  if (error) throw new Error(`저장하지 못했어요: ${error.message}`);
}
const view = (store: Store) =>
  store.list.map((md) => parseRecipe(md, "")).filter((r): r is Recipe => !!r).sort((a, b) => (Number(a.no) || 999) - (Number(b.no) || 999));

/** 공실뉴스 지침서 목록 + 지금 로그인한 사람이 고칠 수 있나 */
export async function guidesLoad(): Promise<{ list: Recipe[]; admin: boolean; server: boolean }> {
  const [{ store, saved }, adm] = await Promise.all([load(), isAdmin().catch(() => false)]);
  return { list: view(store), admin: adm, server: saved };
}

/** 고치기(no 있음) · 새로 만들기(no 없음) — 최고관리자만 */
export async function guideSave(md: string, no?: string): Promise<{ list: Recipe[]; no: string }> {
  if (!(await isAdmin())) throw new Error("공실뉴스 지침서는 최고관리자만 고칠 수 있어요.");
  const r0 = parseRecipe(md, "");
  if (!r0) throw new Error("지침서 맨 위 칸(id·이름)이 비었어요.");
  const { store } = await load();
  let n = no && /^\d+$/.test(no) ? no : "";
  const i = n ? store.list.findIndex((x) => parseRecipe(x, "")?.no === n) : -1;
  if (!n || i < 0) n = String(store.next++);
  // id 가 다른 지침서와 겹치면 번호를 붙여 구분 (프로젝트는 id 로 지침서를 찾는다)
  const ids = new Set(store.list.filter((_, k) => k !== i).map((x) => parseRecipe(x, "")?.id));
  let out = withNo(md, n);
  if (ids.has(r0.id)) out = out.replace(/^id:.*$/m, `id: ${r0.id}-${n}`);
  if (i >= 0) store.list[i] = out;
  else store.list.push(out);
  await put(store);
  return { list: view(store), no: n };
}

/** 지우기 — 최고관리자만. 번호는 다시 쓰지 않는다 */
export async function guideDelete(no: string): Promise<{ list: Recipe[] }> {
  if (!(await isAdmin())) throw new Error("공실뉴스 지침서는 최고관리자만 지울 수 있어요.");
  const { store } = await load();
  store.list = store.list.filter((x) => parseRecipe(x, "")?.no !== String(no));
  await put(store);
  return { list: view(store) };
}
