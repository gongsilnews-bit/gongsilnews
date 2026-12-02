"use client";

import React from "react";
import { KAKAO_KEY_RE } from "@/app/sites/[subdomain]/theme";
import type { EditorSkin } from "./HeroSlidesEditor";

/**
 * 카카오 지도 키 — 부동산이 직접 넣는다 (2026-12-02 사장님: "부동산이 넣어야 한다고 명시")
 *  카카오 지도는 앱마다 하루 무료 한도가 있어, 회원마다 자기 카카오 앱의 JavaScript 키를 쓴다.
 *  넣은 키는 그 회원 홈페이지(서브도메인)의 모든 지도에 쓰인다. 비어 있으면 홈페이지에 지도가 나오지 않는다
 *  (공실뉴스 키로 대신 띄우지 않는다 — 처음부터 무료로 주면 나중에 문제, 2026-12-02 사장님). 편집기 미리보기만 공실뉴스 키
 *  저장: intake.kakao_js_key (JavaScript 키는 원래 홈페이지에 드러나는 공개용 키)
 */
export default function KakaoKeyField({ skin, intake, setIntake, subdomain }: { skin: EditorSkin; intake: Record<string, any>; setIntake: (v: Record<string, any>) => void; subdomain: string }) {
  const { field, label, border, text, sub, dark } = skin;
  const key = String(intake.kakao_js_key || "").trim();
  const ok = KAKAO_KEY_RE.test(key);
  const site = `https://${subdomain || "내주소"}.gongsilnews.com`;
  const step: React.CSSProperties = { margin: "0 0 6px", fontSize: 12.5, color: text, lineHeight: 1.6 };

  return (
    <div>
      <label style={label}>
        카카오 지도 키 <span style={{ color: "#ef4444", fontWeight: 800 }}>(필수)</span>
      </label>
      <input
        style={{ ...field, borderColor: key && !ok ? "#ef4444" : (field.borderColor as string) }}
        value={intake.kakao_js_key || ""}
        onChange={(e) => setIntake({ ...intake, kakao_js_key: e.target.value.trim() })}
        placeholder="카카오 JavaScript 키 (영문·숫자 32자리)"
        spellCheck={false}
      />
      {!key && (
        <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#ef4444", fontWeight: 700, lineHeight: 1.6 }}>
          키를 넣기 전에는 홈페이지에 지도가 나오지 않습니다 (공실네트워크 지도 · 오시는 길 지도). 아래 순서대로 받아 넣어 주세요. 편집기 미리보기에서만 지도가 보입니다.
        </p>
      )}
      {key && !ok && (
        <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#ef4444", fontWeight: 700 }}>
          키 모양이 아닙니다. [JavaScript 키] 칸의 영문·숫자 32자리를 그대로 붙여넣어 주세요.
        </p>
      )}
      {ok && <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#059669", fontWeight: 700 }}>저장하면 내 홈페이지의 모든 지도가 이 키로 뜹니다.</p>}

      <div style={{ marginTop: 10, padding: "12px 14px", borderRadius: 9, border: `1px solid ${border}`, background: dark ? "#111827" : "#f8fafc" }}>
        <p style={{ ...step, fontWeight: 800, marginBottom: 8 }}>키 받는 법 (5분)</p>
        <p style={step}>1. <a href="https://developers.kakao.com/console/app" target="_blank" rel="noopener noreferrer" style={{ color: "#2563eb", fontWeight: 700 }}>카카오 개발자 사이트</a>에 부동산 카카오 계정으로 로그인 → <b>앱 만들기</b> (앱 이름은 상호)</p>
        <p style={step}>2. 만든 앱 → <b>플랫폼</b> → <b>Web 플랫폼 등록</b> → 사이트 도메인에 아래 주소를 넣기</p>
        <div style={{ display: "flex", gap: 6, margin: "2px 0 8px 14px" }}>
          <code style={{ flex: 1, minWidth: 0, padding: "6px 9px", borderRadius: 6, background: dark ? "#1f2937" : "#fff", border: `1px solid ${border}`, fontSize: 12.5, color: text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{site}</code>
          <button type="button" onClick={() => { try { void navigator.clipboard.writeText(site); } catch { /* 복사 막힘 */ } }}
            style={{ padding: "5px 10px", borderRadius: 6, border: `1px solid ${border}`, background: "transparent", color: text, fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>복사</button>
        </div>
        <p style={step}>3. <b>제품 설정 → 카카오맵</b>을 <b>사용 설정</b>으로 켜기</p>
        <p style={{ ...step, marginBottom: 0 }}>4. <b>앱 키</b>의 <b>JavaScript 키</b>를 복사해 위 칸에 붙여넣고 [저장하기]</p>
        <p style={{ margin: "8px 0 0", fontSize: 12, color: sub, lineHeight: 1.6 }}>카카오 지도는 키마다 하루 무료 한도가 있어, 부동산마다 자기 키를 씁니다. JavaScript 키는 홈페이지에 드러나는 공개용 키라 넣어도 안전합니다.</p>
      </div>
    </div>
  );
}
