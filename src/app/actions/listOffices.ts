"use server";
/**
 * 블럭지도검색 [리스트보기] 표의 등록자 칸 (2026-12-10 사장님: "첨부한 것과 같은 정보") — 올린 부동산 이름·전화.
 *  값은 DB 그대로, 없으면 빈칸 (지어내지 않는다). 한 번에 최대 200명.
 */
import { createClient } from "@supabase/supabase-js";

const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export type ListOffice = { name: string; phone: string };

export async function getListOffices(ownerIds: string[]): Promise<Record<string, ListOffice>> {
  const ids = [...new Set(ownerIds.filter(Boolean))].slice(0, 200);
  if (!ids.length) return {};
  const { data } = await admin().from("members").select("id, name, phone, agencies(name, phone, cell)").in("id", ids);
  const out: Record<string, ListOffice> = {};
  for (const m of (data || []) as any[]) {
    const a: any = (Array.isArray(m.agencies) ? m.agencies[0] : m.agencies) || null;
    out[m.id] = { name: String(a?.name || m.name || ""), phone: String(a?.phone || a?.cell || m.phone || "") };
  }
  return out;
}
