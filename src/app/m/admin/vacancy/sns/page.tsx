"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */

// [SNS 올리기] 모바일 웹 — 앱 SNS 올리기(gongsilnews-app/app/sns/[id].tsx)와 같은 흐름 (2026-12-14 사장님: "어플에서 SNS올리기와 같이 모바일에서도")
//  들어오는 곳: 모바일 공실관리 카드의 [SNS 올리기] (예전 [AI 물건보고서 만들기] 자리)
//  ① 올릴 곳 ② 글 쓰기 (회원 본인 ChatGPT·Gemini — 질문 복사 → AI → 답 [복사] → 돌아오면 읽음) ③ 채널마다 [올리기]
//  글은 앱과 같은 서버(/api/app/sns)가 만든다 → 앱과 같은 질문·같은 글 모양. 서버 AI 안 씀.
//  웹은 사진을 고른 앱으로 바로 못 넘긴다 → 휴대폰 공유 창(navigator.share)에서 회원이 그 앱을 고른다. 안 되면 사진 저장.

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import MobileBackTopBar from "@/app/m/_components/header/MobileBackTopBar";
import { cleanAddr, priceText, Vacancy } from "@/app/m/network/_lib/gongsil";
import { detailRows } from "./detailRows";

const NAVY = "#102c57";
type Ch = "instagram" | "threads" | "facebook";
type Written = { text: string; posts: string[]; media: string[] };
const CHANNELS: { id: Ch; name: string; color: string }[] = [
  { id: "instagram", name: "인스타그램", color: "#dd2a7b" },
  { id: "threads", name: "스레드", color: "#111111" },
  { id: "facebook", name: "페이스북", color: "#1877f2" },
];
const AIS = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app" },
  { id: "claude", name: "Claude", url: "https://claude.ai/new" }, // 2026-12-14 사장님: "클로드도 넣어줘" (앱과 같게)
];
const AI_KEY = "gs-m-sns-ai";
const FIELDS =
  "id, vacancy_no, status, trade_type, address_exposure, property_type, sub_category, deposit, monthly_rent, maintenance_fee, sido, sigungu, dong, building_name, lat, lng, created_at, exposure_type, realtor_commission, commission_type, room_count, bath_count, exclusive_m2, supply_m2, direction, themes, options, metadata, parking, move_in_date, current_floor, total_floor, owner_role, complex_id, detail_addr, description, infrastructure, owner_id, apt_dong, vacancy_photos(url, sort_order)";

const supabase = createClient();

/** 등록 사진 — 순서대로 */
const photosOf = (v: Vacancy): string[] =>
  (Array.isArray(v.vacancy_photos) ? [...v.vacancy_photos].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)) : []).map((p: any) => p.url).filter(Boolean);

/** 앱 vacancyForAi 와 같은 매물 정보 */
function vacancyForAi(v: Vacancy) {
  const fields = detailRows(v, false).filter((r) => r.label !== "공실번호" && r.value !== "-");
  if (v.description) fields.push({ label: "상세설명", value: String(v.description).trim() });
  const infra = v.infrastructure && typeof v.infrastructure === "object"
    ? Object.entries(v.infrastructure as Record<string, unknown>).filter(([, l]) => Array.isArray(l) && l.length).map(([k, l]) => `${k}: ${(l as string[]).join(", ")}`).join(" / ")
    : "";
  return {
    vacancyId: v.id,
    title: [cleanAddr(v), v.trade_type].filter(Boolean).join(" "),
    priceText: priceText(v),
    fields,
    themes: Array.isArray(v.themes) ? v.themes : [],
    infra,
    images: photosOf(v),
  };
}

async function call<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("로그인이 필요합니다.");
  const r = await fetch("/api/app/sns", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ success: false, error: `서버 응답 오류 (${r.status})` }));
  if (!j.success) throw new Error(j.error || `처리하지 못했습니다 (${r.status})`);
  return j as T;
}

const looksLikeAnswer = (t: string, prompt: string) => !!t && t !== prompt && /[{]/.test(t) && /"(instagram|threads|facebook|sns)"/.test(t);

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

/** 사진을 받아 JPEG 파일로 (인스타그램은 webp 를 못 받는 경우가 있어 바꾼다) */
async function toJpegFiles(urls: string[]): Promise<File[]> {
  const out: File[] = [];
  for (let i = 0; i < urls.length; i++) {
    try {
      const blob = await (await fetch(urls[i], { mode: "cors" })).blob();
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      c.getContext("2d")!.drawImage(bmp, 0, 0);
      const jpg = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
      if (jpg) out.push(new File([jpg], `gongsil_${i + 1}.jpg`, { type: "image/jpeg" }));
    } catch { /* 못 받은 사진은 건너뛴다 */ }
  }
  return out;
}

const STORE_URL = "https://play.google.com/store/apps/details?id=com.gongsilnews.app";

/** 안드로이드에서 앱이 없을 때 — 공실관리 [SNS 올리기]가 여기로 보낸다 (2026-12-14 사장님: "앱이 없으면 앱을 설치하세요") */
function InstallApp() {
  return (
    <Wrap>
      <div style={{ margin: "40px 20px 0", padding: "28px 20px", borderRadius: 16, border: "1px solid #e5e7eb", textAlign: "center" }}>
        <img src="/new_logo.png" alt="" style={{ width: 56, height: 56, objectFit: "contain", margin: "0 auto 14px", display: "block" }} />
        <div style={{ fontSize: 18, fontWeight: 800, color: "#111827", marginBottom: 10 }}>SNS 올리기는 공실뉴스 앱에서 해요</div>
        <div style={{ fontSize: 14.5, color: "#4b5563", lineHeight: 1.6, marginBottom: 22 }}>
          인스타그램·스레드·페이스북으로<br />사진과 글이 바로 넘어갑니다.
        </div>
        <a href={STORE_URL} style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 50, borderRadius: 12, background: NAVY, color: "#fff", fontSize: 16, fontWeight: 800, textDecoration: "none" }}>앱 설치하기</a>
      </div>
    </Wrap>
  );
}

function SnsInner() {
  const sp = useSearchParams();
  if (sp.get("install") === "1") return <InstallApp />;
  return <SnsFlow id={sp.get("id") || ""} />;
}

function SnsFlow({ id }: { id: string }) {
  const [v, setV] = useState<Vacancy | null>(null);
  const [err, setErr] = useState("");
  const [on, setOn] = useState<Record<Ch, boolean>>({ instagram: true, threads: true, facebook: true });
  const [ai, setAi] = useState("chatgpt");
  const [step, setStep] = useState<"idle" | "making" | "asking" | "parsing">("idle");
  const [paste, setPaste] = useState("");
  const [written, setWritten] = useState<Partial<Record<Ch, Written>>>({});
  const [toast, setToast] = useState("");
  const [files, setFiles] = useState<Record<string, File[] | "loading">>({});
  const [help, setHelp] = useState<Ch | null>(null);
  const prompt = useRef("");
  const asking = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = (t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  };

  useEffect(() => { try { const k = localStorage.getItem(AI_KEY); if (AIS.some((a) => a.id === k)) setAi(k as string); } catch { /* */ } }, []);

  useEffect(() => {
    if (!id) { setErr("공실을 찾지 못했어요."); return; }
    supabase.from("vacancies").select(FIELDS).eq("id", id).maybeSingle().then(({ data, error }) => {
      if (error || !data) setErr("공실을 불러오지 못했어요.");
      else setV(data);
    });
  }, [id]);

  const chosen = CHANNELS.filter((c) => on[c.id]).map((c) => c.id);

  const take = useCallback(async (text: string) => {
    if (!v) return;
    asking.current = false;
    setStep("parsing");
    try {
      const r = await call<{ channels: Partial<Record<Ch, Written>> }>({ op: "parse", vacancy: vacancyForAi(v), text });
      const got = Object.fromEntries(Object.entries(r.channels).filter(([c]) => chosen.includes(c as Ch))) as Partial<Record<Ch, Written>>;
      if (!Object.keys(got).length) throw new Error("답에 SNS 글이 없어요. 답이 다 나온 뒤 [복사]를 눌러 주세요.");
      setWritten((w) => ({ ...w, ...got }));
      setPaste("");
      setStep("idle");
      say("글이 들어왔어요. 채널마다 [올리기]를 눌러 주세요.");
    } catch (e: any) {
      asking.current = true;
      setStep("asking");
      alert(`답을 읽지 못했어요\n\n${e.message}`);
    }
  }, [v, chosen.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // AI 에서 돌아오면 복사해 둔 답을 읽어 본다 (브라우저가 막으면 [복사한 답 가져오기]·붙여넣기 칸으로)
  useEffect(() => {
    const onBack = async () => {
      if (document.visibilityState !== "visible" || !asking.current) return;
      await new Promise((r) => setTimeout(r, 600));
      try {
        const t = await navigator.clipboard.readText();
        if (looksLikeAnswer(t, prompt.current)) take(t);
      } catch { /* 권한이 없으면 회원이 직접 */ }
    };
    document.addEventListener("visibilitychange", onBack);
    return () => document.removeEventListener("visibilitychange", onBack);
  }, [take]);

  // 글이 들어오면 사진을 미리 JPEG 로 받아 둔다 — 공유 창은 누른 바로 그때 열어야 해서 (받는 동안 기다리면 브라우저가 막음)
  useEffect(() => {
    (Object.keys(written) as Ch[]).forEach((ch) => {
      const w = written[ch]!;
      const media = (w.media.length ? w.media : v ? photosOf(v) : []).slice(0, 10);
      const key = media.join("|");
      if (!media.length || files[key]) return;
      setFiles((f) => ({ ...f, [key]: "loading" }));
      toJpegFiles(media).then((fs) => setFiles((f) => ({ ...f, [key]: fs })));
    });
  }, [written, v]); // eslint-disable-line react-hooks/exhaustive-deps

  // 질문은 미리 받아 둔다 — 휴대폰 브라우저는 단추를 누른 바로 그 순간에만 복사를 허락해서,
  //  누른 뒤 서버를 기다렸다 복사하면 막혀 이전에 복사한 글이 AI 에 들어갔음 (2026-12-14 사장님: "왜 이렇게 나오지?")
  const [ready, setReady] = useState<{ key: string; prompt: string } | null>(null);
  const [prepErr, setPrepErr] = useState("");
  const chosenKey = chosen.join(",");
  useEffect(() => {
    if (!v || !chosen.length) return;
    let dead = false;
    setReady(null); setPrepErr("");
    call<{ prompt: string }>({ op: "prompt", vacancy: vacancyForAi(v), only: chosen.length < 3 ? chosen : [] })
      .then((r) => { if (!dead) setReady({ key: chosenKey, prompt: r.prompt }); })
      .catch((e) => { if (!dead) setPrepErr(e.message || "질문을 만들지 못했어요."); });
    return () => { dead = true; };
  }, [v, chosenKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const write = () => {
    if (!v) return;
    if (!chosen.length) { alert("올릴 채널을 하나 이상 골라 주세요."); return; }
    if (prepErr) { alert(`질문을 만들지 못했어요\n\n${prepErr}`); return; }
    if (!ready || ready.key !== chosenKey) { say("질문을 준비하는 중이에요. 잠시 뒤 다시 눌러 주세요."); return; }
    const site = AIS.find((x) => x.id === ai) || AIS[0];
    // 누른 그 순간: 먼저 복사 → 그다음 AI 열기 (여는 것도 누른 순간에 해야 막히지 않는다)
    const copied = copy(ready.prompt);
    prompt.current = ready.prompt;
    asking.current = true;
    setStep("asking");
    window.open(site.url, "_blank");
    copied.then((ok) => say(ok ? `질문을 복사했어요. ${site.name} 입력 칸을 길게 눌러 [붙여넣기] 하세요.` : "복사가 막혔어요. 다시 한 번 눌러 주세요."));
  };

  const fromClipboard = async () => {
    let t = "";
    try { t = await navigator.clipboard.readText(); } catch { /* */ }
    const name = (AIS.find((x) => x.id === ai) || AIS[0]).name;
    if (!looksLikeAnswer(t, prompt.current)) { alert(`복사한 답을 읽지 못했어요\n\n${name} 답의 코드 상자에서 [복사]를 누른 뒤 다시 눌러 주세요. 안 되면 아래 칸에 붙여 넣어 주세요.`); return; }
    take(t);
  };

  const post = async (ch: Ch, text: string, media: string[]) => {
    const name = CHANNELS.find((c) => c.id === ch)!.name;
    // 기다리지 않고 바로 공유 창까지 — 누른 순간이 지나면 브라우저가 막는다
    void copy(text);
    const got = files[media.slice(0, 10).join("|")];
    if (got === "loading") { say("사진을 준비하는 중이에요. 잠시 뒤 다시 눌러 주세요."); return; }
    const fs = Array.isArray(got) ? got : [];
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (fs.length && nav.share && nav.canShare?.({ files: fs })) {
      say(`글을 복사했어요. 공유 창에서 ${name}을 고르고, 글 칸은 길게 눌러 [붙여넣기] 하세요.`);
      try { await nav.share({ files: fs }); } catch { /* 회원이 닫음 */ }
      return;
    }
    // 공유 창이 안 되는 휴대폰 — 사진을 저장하고 그 앱에서 고르게
    fs.forEach((f) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f); a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    setHelp(ch);
  };

  const setText = (ch: Ch, text: string) => setWritten((w) => (w[ch] ? { ...w, [ch]: { ...w[ch]!, text } } : w));

  if (err) return <Wrap><p style={{ textAlign: "center", marginTop: 60, color: "#6b7280" }}>{err}</p></Wrap>;
  if (!v) return <Wrap><p style={{ textAlign: "center", marginTop: 60, color: "#6b7280" }}>불러오는 중…</p></Wrap>;

  const photos = photosOf(v);
  const busy = step === "making" || step === "parsing";
  const aiName = (AIS.find((x) => x.id === ai) || AIS[0]).name;

  return (
    <Wrap>
      {/* 고른 공실 */}
      <div style={{ display: "flex", gap: 12, alignItems: "center", margin: 16, padding: 12, borderRadius: 12, border: "1px solid #e5e7eb" }}>
        {photos[0] ? <img src={photos[0]} alt="" style={{ width: 64, height: 64, borderRadius: 8, objectFit: "cover", background: "#f3f4f6" }} /> : <div style={{ width: 64, height: 64, borderRadius: 8, background: "#f3f4f6" }} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{cleanAddr(v)}</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: NAVY, marginTop: 2 }}>{priceText(v)}</div>
          <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>사진 {photos.length}장{v.vacancy_no ? ` · 공실번호 ${v.vacancy_no}` : ""}</div>
        </div>
      </div>
      {!photos.length && <p style={{ margin: "-4px 16px 4px", fontSize: 13, color: "#b45309", lineHeight: 1.5 }}>등록된 사진이 없어요. 인스타그램은 사진이 있어야 올릴 수 있어요. 공실 수정에서 사진을 먼저 넣어 주세요.</p>}

      {/* ① 올릴 곳 */}
      <Step n={1} title="올릴 곳" />
      <div style={chips}>
        {CHANNELS.map((c) => (
          <button key={c.id} onClick={() => setOn((o) => ({ ...o, [c.id]: !o[c.id] }))} style={{ ...chip, ...(on[c.id] ? chipOn : {}) }}>
            <span style={{ fontSize: 16 }}>{on[c.id] ? "☑" : "☐"}</span>{c.name}
          </button>
        ))}
      </div>

      {/* ② 글 쓰기 */}
      <Step n={2} title="글 쓰기" sub="내 AI 계정으로 씁니다" />
      <div style={chips}>
        {AIS.map((x) => (
          <button key={x.id} onClick={() => { setAi(x.id); try { localStorage.setItem(AI_KEY, x.id); } catch { /* */ } }} style={{ ...chip, ...(ai === x.id ? chipOn : {}) }}>
            <span style={{ fontSize: 15 }}>{ai === x.id ? "◉" : "○"}</span>{x.name}
          </button>
        ))}
      </div>
      <button disabled={busy} onClick={write} style={{ display: "block", width: "calc(100% - 32px)", margin: "12px 16px 0", height: 50, borderRadius: 12, border: "none", background: NAVY, color: "#fff", fontSize: 16, fontWeight: 800, opacity: busy ? 0.8 : 1, cursor: "pointer" }}>
        {!ready && !prepErr && chosen.length ? "질문 준비 중…" : Object.keys(written).length ? "글 다시 쓰기" : `${aiName}로 글 쓰기`}
      </button>

      {(step === "asking" || step === "parsing") && (
        <div style={{ margin: "16px 16px 0", padding: 14, borderRadius: 12, background: "#f8fafc", border: "1px solid #e5e7eb" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: NAVY, marginBottom: 6 }}>{aiName}에서 이렇게 해 주세요</div>
          <div style={guideLine}>1. 입력 칸을 길게 눌러 [붙여넣기] → 보내기</div>
          <div style={guideLine}>2. 답이 다 나오면 코드 상자의 [복사]</div>
          <div style={guideLine}>3. 이 화면으로 돌아와 [복사한 답 가져오기]</div>
          {step === "parsing" ? (
            <div style={{ marginTop: 12, fontSize: 13.5, color: NAVY, fontWeight: 700 }}>받은 글을 채널마다 나누는 중…</div>
          ) : (
            <>
              <button onClick={fromClipboard} style={ghost}>복사한 답 가져오기</button>
              <textarea value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="안 들어오면 여기에 답을 붙여 넣으세요" style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 10, minHeight: 70, borderRadius: 10, border: "1px solid #e5e7eb", padding: 10, fontSize: 13, resize: "vertical" }} />
              {!!paste.trim() && <button onClick={() => take(paste)} style={ghost}>붙여 넣은 답으로 만들기</button>}
            </>
          )}
        </div>
      )}

      {/* ③ 채널마다 올리기 */}
      {Object.keys(written).length > 0 && <Step n={3} title="올리기" sub="글은 복사되고 공유 창에서 앱을 고릅니다" />}
      {CHANNELS.filter((c) => written[c.id]).map((c) => {
        const w = written[c.id]!;
        const media = (w.media.length ? w.media : photos).slice(0, 10);
        const text = c.id === "threads" && w.posts.length > 1 ? w.posts.join("\n\n") : w.text;
        const ready = files[media.join("|")];
        return (
          <div key={c.id} style={{ margin: "0 16px 14px", padding: 14, borderRadius: 12, border: "1px solid #e5e7eb" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span style={{ width: 10, height: 10, borderRadius: 5, background: c.color }} />
              <span style={{ fontSize: 15, fontWeight: 800, color: "#111827", flex: 1 }}>{c.name}</span>
              <span style={{ fontSize: 12, color: "#6b7280" }}>사진 {media.length}장</span>
            </div>
            <div style={{ display: "flex", gap: 6, overflowX: "auto", marginBottom: 10 }}>
              {media.map((u) => <img key={u} src={u} alt="" style={{ width: 64, height: 64, flexShrink: 0, borderRadius: 6, objectFit: "cover", background: "#f3f4f6" }} />)}
            </div>
            <textarea value={text} onChange={(e) => setText(c.id, e.target.value)} style={{ display: "block", width: "100%", boxSizing: "border-box", minHeight: 160, borderRadius: 10, border: "1px solid #e5e7eb", padding: 10, fontSize: 14, lineHeight: 1.5, color: "#111827", resize: "vertical" }} />
            {c.id === "threads" && (
              <div style={{ fontSize: 12, marginTop: 4, textAlign: "right", color: text.length > 500 ? "#dc2626" : "#9ca3af", fontWeight: text.length > 500 ? 800 : 500 }}>
                {text.length > 500 ? `${text.length}/500자 — 스레드는 500자까지예요. 본문을 조금 줄여 주세요` : `${text.length}/500자`}
              </div>
            )}
            <button onClick={() => post(c.id, text, media)} style={{ display: "block", width: "100%", marginTop: 12, height: 48, borderRadius: 12, border: "none", background: c.color, color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", opacity: ready === "loading" ? 0.7 : 1 }}>
              {ready === "loading" ? "사진 준비 중…" : `${c.name}에 올리기`}
            </button>
          </div>
        );
      })}

      {/* 공유 창이 안 되는 휴대폰 — 사진 저장 뒤 안내 */}
      {help && (
        <div onClick={() => setHelp(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 14, padding: "20px 18px", width: "100%", maxWidth: 360 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", marginBottom: 10 }}>글을 복사하고 사진을 저장했어요</div>
            <div style={{ fontSize: 14, color: "#374151", lineHeight: 1.6 }}>
              {CHANNELS.find((x) => x.id === help)!.name} 앱을 열어 새 글을 만들고, 방금 저장한 사진을 고른 뒤 글 칸을 길게 눌러 [붙여넣기] 하세요.
            </div>
            <button onClick={() => setHelp(null)} style={{ ...ghost, marginTop: 16 }}>확인</button>
          </div>
        </div>
      )}

      {!!toast && (
        <div style={{ position: "fixed", left: "50%", bottom: 96, transform: "translateX(-50%)", maxWidth: 400, width: "calc(100% - 40px)", background: "rgba(17,24,39,0.92)", color: "#fff", fontSize: 14, lineHeight: 1.5, padding: "12px 16px", borderRadius: 12, zIndex: 1001, textAlign: "center" }}>{toast}</div>
      )}
    </Wrap>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: "#fff", paddingTop: 56, paddingBottom: 110 }}>
      <MobileBackTopBar title="SNS 올리기" fallback="/m/admin/vacancy" />
      {children}
    </div>
  );
}

function Step({ n, title, sub }: { n: number; title: string; sub?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "18px 16px 10px" }}>
      <span style={{ width: 22, height: 22, borderRadius: 11, background: NAVY, color: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span>
      <span style={{ fontSize: 16, fontWeight: 800, color: "#111827" }}>{title}</span>
      {!!sub && <span style={{ fontSize: 12, color: "#9ca3af" }}>{sub}</span>}
    </div>
  );
}

const chips: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8, margin: "0 16px" };
const chip: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, padding: "9px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff", fontSize: 14, fontWeight: 700, color: "#374151", cursor: "pointer" };
const chipOn: React.CSSProperties = { borderColor: NAVY, background: "#eef2f8", color: NAVY };
const guideLine: React.CSSProperties = { fontSize: 13.5, color: "#374151", lineHeight: "21px" };
const ghost: React.CSSProperties = { display: "block", width: "100%", marginTop: 10, height: 42, borderRadius: 10, border: `1px solid ${NAVY}`, background: "#fff", color: NAVY, fontSize: 14, fontWeight: 800, cursor: "pointer" };

export default function MobileSnsPage() {
  return (
    <Suspense fallback={null}>
      <SnsInner />
    </Suspense>
  );
}
