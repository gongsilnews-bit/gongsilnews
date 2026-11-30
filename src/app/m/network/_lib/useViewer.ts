// 지금 보는 사람 — 앱 gongsilnews-app/src/lib/useViewer.ts 를 웹으로 옮김 (2026-11-30)
// 로그인 여부 · 부동산 회원(관리자 포함) 여부 · 회원 번호 — 공실을 가릴지 정할 때 쓴다
// known = 로그인 정보와 회원 등급을 다 읽었는지. 다 읽기 전에는 가릴 수 있는 매물을 가려 둔다
import { useEffect, useState } from "react";
import { supabase } from "./data";

const REALTOR = ["REALTOR", "부동산회원", "ADMIN", "SUPER_ADMIN", "최고관리자"];
type Viewer = { loggedIn: boolean; realtor: boolean; uid: string | null };
let cache: Viewer | null = null;
let loading: Promise<Viewer> | null = null; // 카드마다 따로 묻지 않게 한 번만

function loadViewer(): Promise<Viewer> {
  if (!loading) {
    loading = (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id || null;
      if (!uid) return { loggedIn: false, realtor: false, uid: null };
      const { data: m } = await supabase.from("members").select("role").eq("id", uid).maybeSingle();
      const r = String(m?.role || "").toUpperCase();
      return { loggedIn: true, realtor: REALTOR.includes(r), uid };
    })().then((v) => { cache = v; return v; }).catch(() => { loading = null; return { loggedIn: false, realtor: false, uid: null }; });
  }
  return loading;
}

export function useViewer() {
  const [v, setV] = useState<Viewer | null>(cache);
  useEffect(() => {
    if (cache) return;
    let alive = true;
    loadViewer().then((x) => { if (alive) setV(x); });
    return () => { alive = false; };
  }, []);
  return { loggedIn: !!v?.loggedIn, realtor: !!v?.realtor, uid: v?.uid || null, known: !!v };
}

/** 사이트와 같은 가림 규칙: 경매·공매는 로그인하면 모두 보임 · "부동산노출" 공실은 부동산 회원·관리자·내 공실만 */
export function hiddenFor(v: { trade_type?: string | null; exposure_type?: string | null; owner_id?: string | null }, w: { loggedIn: boolean; realtor: boolean; uid: string | null }) {
  if (v.trade_type === "경매" || v.trade_type === "공매") return !w.loggedIn;
  return v.exposure_type === "부동산노출" && !w.realtor && !(w.uid && v.owner_id === w.uid);
}

/** 아직 누구인지 모르는 동안 — 누군가에게는 가려질 수 있는 매물인지 */
export const mayBeHidden = (v: { trade_type?: string | null; exposure_type?: string | null }) =>
  v.trade_type === "경매" || v.trade_type === "공매" || v.exposure_type === "부동산노출";
