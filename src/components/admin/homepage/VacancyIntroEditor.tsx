"use client";

import React, { useState } from "react";
import { getSiteVacancyBrief } from "@/app/actions/vacancy";
import { defaultVacancyIntro, type VacancyIntros } from "@/utils/vacancyIntro";
import type { EditorSkin } from "./HeroSlidesEditor";

/**
 * [매물 소개글] — 내 홈페이지에 보일 매물 소개를 직접 쓴다 (2026-12-02 사장님: "손님용 소개글은 홈페이지 관리에서")
 *  다른 부동산 매물도 내 홈페이지에서는 내가 쓴 글이 상세설명 자리에 나온다. 안 쓰면 기본 소개글(매물 정보로만)
 *  저장: intake.vacancy_intros = { [매물 id]: { no, text } }
 */
type Brief = Awaited<ReturnType<typeof getSiteVacancyBrief>>;

export default function VacancyIntroEditor({ skin, intake, setIntake, subdomain, officeName }: {
  skin: EditorSkin; intake: Record<string, any>; setIntake: (v: Record<string, any>) => void; subdomain: string; officeName: string;
}) {
  const { field, label, border, text, sub, dark } = skin;
  const intros: VacancyIntros = intake.vacancy_intros || {};
  const [no, setNo] = useState("");
  const [brief, setBrief] = useState<Brief>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = async (n?: string) => {
    const num = Number(String(n ?? no).replace(/[^0-9]/g, ""));
    if (!num) return setMsg("공실번호를 숫자로 넣어 주세요.");
    if (!subdomain) return setMsg("[기본설정]에서 웹페이지 주소를 먼저 정해 주세요.");
    setBusy(true); setMsg("");
    const b = await getSiteVacancyBrief(subdomain, num).catch(() => null);
    setBusy(false);
    if (!b) { setBrief(null); return setMsg("이 홈페이지에서 볼 수 있는 매물이 아닙니다. 번호를 확인해 주세요."); }
    setBrief(b);
    setNo(String(b.no ?? num));
    setDraft(intros[b.id]?.text || "");
  };
  const save = () => {
    if (!brief) return;
    const next = { ...intros };
    if (draft.trim()) next[brief.id] = { no: brief.no ?? undefined, text: draft.trim() };
    else delete next[brief.id];
    setIntake({ ...intake, vacancy_intros: next });
    setMsg(draft.trim() ? "넣었습니다. 아래 [저장하기]를 눌러야 홈페이지에 나옵니다." : "소개글을 지웠습니다. [저장하기]를 눌러 주세요.");
  };
  const remove = (id: string) => {
    const next = { ...intros };
    delete next[id];
    setIntake({ ...intake, vacancy_intros: next });
    if (brief?.id === id) setDraft("");
  };

  const small: React.CSSProperties = { padding: "6px 11px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };
  const list = Object.entries(intros);

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: sub, lineHeight: 1.6 }}>
        내 홈페이지에서 매물 상세설명 자리에 나올 글을 직접 씁니다. <b>다른 부동산 매물</b>은 그 부동산의 원래 설명(상호·연락처)이 손님에게 나가지 않고,
        여기서 쓴 글이 나옵니다. 안 쓰면 매물 정보로 만든 <b>기본 소개글</b>이 나옵니다.
      </p>

      <label style={{ ...label, marginBottom: 5 }}>공실번호</label>
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        <input style={{ ...field, flex: 1 }} value={no} onChange={(e) => setNo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void load(); } }} placeholder="예: 87890" inputMode="numeric" />
        <button type="button" style={{ ...small, background: "#059669", color: "#fff", border: 0 }} onClick={() => void load()} disabled={busy}>{busy ? "찾는 중" : "불러오기"}</button>
      </div>

      {brief && (
        <div style={{ border: `1px solid ${border}`, borderRadius: 10, padding: 12, marginBottom: 10, background: dark ? "#111827" : "#fcfdfe" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {brief.photo ? <img src={brief.photo} alt="" style={{ width: 56, height: 44, objectFit: "cover", borderRadius: 6, flexShrink: 0 }} /> : <span style={{ width: 56, height: 44, borderRadius: 6, background: "#e5e7eb", flexShrink: 0 }} />}
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: text }}>{brief.no} · {brief.kind} {brief.price}</span>
              <span style={{ display: "block", fontSize: 12, color: sub }}>{brief.where} · {brief.mine ? "내 매물" : "다른 부동산 매물"}</span>
            </span>
          </div>
          <textarea style={{ ...field, minHeight: 150, resize: "vertical", fontFamily: "inherit", lineHeight: 1.6 }} value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
            placeholder={brief.mine ? "비워 두면 원래 상세설명이 나옵니다" : defaultVacancyIntro(brief.raw, officeName)} />
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 8 }}>
            {brief.original && <button type="button" style={small} onClick={() => setDraft(brief.original)}>원래 설명 가져오기 (전화번호 뺌)</button>}
            <button type="button" style={small} onClick={() => setDraft(defaultVacancyIntro(brief.raw, officeName))}>기본 소개글 넣기</button>
            <button type="button" style={{ ...small, marginLeft: "auto", background: "#059669", color: "#fff", border: 0 }} onClick={save}>이 매물에 넣기</button>
          </div>
          {!brief.mine && <p style={{ margin: "8px 0 0", fontSize: 12, color: sub, lineHeight: 1.5 }}>원래 설명을 가져왔다면 상호·대표 이름 같은 그 부동산 이야기는 지워 주세요.</p>}
        </div>
      )}
      {msg && <p style={{ margin: "0 0 10px", fontSize: 12.5, fontWeight: 700, color: msg.startsWith("넣었") || msg.startsWith("소개글을 지웠") ? "#059669" : "#ef4444" }}>{msg}</p>}

      <label style={{ ...label, marginBottom: 5 }}>소개글을 쓴 매물 ({list.length})</label>
      {list.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12.5, color: sub }}>아직 없습니다.</p>
      ) : list.map(([id, it]) => (
        <div key={id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: `1px solid ${border}` }}>
          <button type="button" onClick={() => void load(String(it.no || ""))} style={{ flex: 1, minWidth: 0, textAlign: "left", border: 0, background: "transparent", cursor: "pointer", color: text, fontFamily: "inherit" }}>
            <span style={{ fontSize: 13, fontWeight: 800 }}>{it.no}</span>
            <span style={{ display: "block", fontSize: 12, color: sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{String(it.text || "").split("\n")[0]}</span>
          </button>
          <button type="button" style={{ ...small, color: "#ef4444", borderColor: "#fca5a5" }} onClick={() => remove(id)}>삭제</button>
        </div>
      ))}
    </div>
  );
}
