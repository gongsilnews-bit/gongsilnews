"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { studioMe } from "@/app/actions/studioMember";

/**
 * 공실뉴스studio 회원 로그인 (2026-12-19 사장님)
 *  공실뉴스 회원 이메일·비밀번호로 로그인한다. 로그인 정보는 이 앱 창의 쿠키에 남아 다음에 켜도 그대로다.
 *  구글·카카오는 앱 창 안에서 막히므로(구글 정책) [공실뉴스로 로그인] = 평소 크롬에서 공실뉴스에 들어가 연결 신호를 받아 온다
 *  (2026-12-21 사장님 "이전에 사용했던 방법 그대로" — 예전 앱의 크롬에서 연결하기, 주소만 gongsilnewsstudio://)
 */
export type Member = { id: string; email: string; name: string; tier: string; tierName: string; points: number };

let cur: Member | null | undefined; // undefined = 아직 확인 전
const subs = new Set<(m: Member | null | undefined) => void>();
const emit = (m: Member | null) => { cur = m; subs.forEach((f) => f(m)); };
let loading: Promise<void> | null = null;

export function refreshMember() {
  loading = studioMe().then((m) => emit(m)).catch(() => emit(null));
  return loading;
}

export function useMember() {
  const [m, setM] = useState<Member | null | undefined>(cur);
  useEffect(() => {
    subs.add(setM);
    if (cur === undefined && !loading) void refreshMember();
    return () => { subs.delete(setM); };
  }, []);
  return m;
}

export async function signIn(email: string, password: string) {
  const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    const msg = /invalid login/i.test(error.message) ? "이메일이나 비밀번호가 맞지 않아요." : /not confirmed/i.test(error.message) ? "메일 확인이 끝나지 않은 계정이에요." : error.message;
    throw new Error(msg);
  }
  await refreshMember();
}

export async function signOut() {
  await createClient().auth.signOut().catch(() => {});
  emit(null);
}

type OauthBridge = { oauthStart?: () => Promise<string>; oauthOpen?: (url: string) => Promise<void>; onOauthCode?: (fn: (r: { code: string; error: string }) => void) => () => void };
/**
 * 통합회원 구글·카카오 로그인 (2026-12-21 사장님 "연결 말고 그냥 로그인되게")
 *  크롬에서 계정만 고르면 이 PC 안 주소로 돌아와 앱이 받는다 → 앱 창에서 코드를 로그인으로 바꾼다.
 *  돌아올 때까지 기다린다 (5분 넘으면 그만).
 */
export async function signInSocial(provider: "google" | "kakao") {
  const s = (globalThis as { gongsilStudio?: OauthBridge }).gongsilStudio;
  const sb = createClient();
  if (!s?.oauthStart || !s.oauthOpen || !s.onOauthCode) {
    // 앱이 아니면(웹) 평소처럼 이 창에서
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/auth/callback` } });
    if (error) throw new Error(error.message);
    return;
  }
  const redirectTo = await s.oauthStart();
  const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data?.url) throw new Error("로그인 화면을 열지 못했어요. 잠시 뒤 다시 해 주세요.");
  const got = new Promise<{ code: string; error: string }>((ok, no) => {
    const t = setTimeout(() => { off(); no(new Error("로그인을 마치지 않았어요. 다시 눌러 주세요.")); }, 5 * 60 * 1000);
    const off = s.onOauthCode!((r) => { clearTimeout(t); off(); ok(r); });
  });
  await s.oauthOpen(data.url);
  const r = await got;
  if (!r.code) throw new Error(r.error ? `로그인하지 못했어요 (${r.error})` : "로그인하지 못했어요.");
  const ex = await sb.auth.exchangeCodeForSession(r.code);
  if (ex.error) throw new Error("로그인하지 못했어요. 다시 눌러 주세요.");
  await refreshMember();
}

/** 크롬에서 공실뉴스 연결 화면 열기 — 거기서 [연결]을 누르면 앱이 신호를 받는다 */
export function openConnect() {
  const s = (globalThis as { gongsilStudio?: { openConnect?: () => Promise<void> } }).gongsilStudio;
  if (s?.openConnect) return s.openConnect();
  window.open("https://www.gongsilnews.com/studio/connect?app=new", "_blank");
}

/** 받은 연결 신호로 로그인 — 신호 풀기(서버) → 1회용 토큰으로 로그인 */
export async function connectWithCode(code: string) {
  const res = await fetch("/api/studio/exchange", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.tokenHash) throw new Error(d.error || "연결하지 못했어요. 다시 연결해 주세요.");
  const { error } = await createClient().auth.verifyOtp({ token_hash: d.tokenHash, type: "magiclink" });
  if (error) throw new Error("연결하지 못했어요. 크롬에서 다시 연결해 주세요.");
  await refreshMember();
}

/** 앱이 넘겨주는 연결 신호 받기 — 한 번만 붙인다. 결과는 onConnectResult 로 */
const results = new Set<(err: string) => void>();
export const onConnectResult = (f: (err: string) => void) => { results.add(f); return () => { results.delete(f); }; };
let listening = false;
export function listenConnect() {
  if (listening) return;
  const s = (globalThis as { gongsilStudio?: { onConnectCode?: (f: (code: string) => void) => void } }).gongsilStudio;
  if (!s?.onConnectCode) return;
  listening = true;
  s.onConnectCode((code) => {
    void connectWithCode(code).then(() => results.forEach((f) => f(""))).catch((e) => results.forEach((f) => f(e instanceof Error ? e.message : String(e))));
  });
}

/** 로그인 창 열기 — 어디서든 부르면 StudioApp 의 LoginDialog 가 뜬다 */
const openers = new Set<() => void>();
export const onLoginOpen = (f: () => void) => { openers.add(f); return () => { openers.delete(f); }; };
export const openLogin = () => openers.forEach((f) => f());
