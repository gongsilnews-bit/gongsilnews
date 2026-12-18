"use client";

// 녹화 [카메라 보정] 칸 — 카메라 고르는 칸 바로 아래 (2026-12-18 사장님 회의)
//  필터·조정(편집기와 같은 칸) · 피부 · 배경(없음/흐리게/사진). 보이는 그대로 녹화되고, 다음 녹화 때도 그대로.
import React, { useEffect, useRef, useState } from "react";
import { AdjustBox, Bar } from "./Keyframes";
import { ColorDots } from "./ColorDots";
import { BG_PRESETS, EDGE_DEFAULT, FADE_DEFAULT, SPREAD_DEFAULT, camFxError, bgPresetThumb, camFxOn, camFxSummary, camFxThumb, COLOR_DEFAULT, COLOR_SWATCHES, MY_MAX, addCamFxImageFile, colorStops, getCamFxImages, mineIndex, removeCamFxImage, useCamFx, type CamBg } from "./camFx";
import { Btn, C, FONT, Icon } from "./ui";

type Tab = "adj" | "skin" | "bg";
const TABS: { id: Tab; name: string }[] = [
  { id: "adj", name: "필터·조정" },
  { id: "skin", name: "얼굴" },
  { id: "bg", name: "배경" },
];
const chip = (on: boolean): React.CSSProperties => ({ flex: 1, height: 34, padding: "0 8px", borderRadius: 5, border: `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: on ? C.text : C.sub, fontSize: 13.5, fontWeight: 700, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" });
const pct = (v?: number) => Math.round((v || 0) * 100);

export function CamFxPanel() {
  const [fx, setFx, st] = useCamFx();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("adj");
  const [thumb, setThumb] = useState("");
  const [err, setErr] = useState("");
  const file = useRef<HTMLInputElement>(null);
  // 필터 견본 — 지금 카메라 한 장 (펼쳐 둔 동안 3초마다 새로)
  useEffect(() => {
    if (!open) return;
    const take = () => {
      const u = camFxThumb();
      if (u) setThumb(u);
    };
    take();
    const t = setInterval(take, 3000);
    return () => clearInterval(t);
  }, [open]);
  const on = camFxOn(fx);
  const summary = camFxSummary(fx);
  const bg: CamBg = fx.bg || "none";
  const mine = getCamFxImages();
  const picked = mineIndex(fx.bgPick);
  const usesSeg = bg !== "none" || (fx.skin || 0) > 0.001;

  return (
    <div style={{ marginTop: 8, border: `1px solid ${open ? C.line2 : "transparent"}`, borderRadius: 8 }}>
      <button type="button" onClick={() => setOpen(!open)}
        style={{ width: "100%", height: 40, padding: "0 12px", borderRadius: open ? "8px 8px 0 0" : 8, border: open ? 0 : `1px solid ${on ? C.accent : C.line2}`, background: on ? C.accentDim : "transparent", color: C.text, fontFamily: FONT, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
        <Icon name="adjust" size={17} />
        <span style={{ fontSize: 14.5, fontWeight: 800 }}>카메라 보정</span>
        <span style={{ flex: 1, textAlign: "left", fontSize: 13, color: on ? C.text : C.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{on ? `· ${summary}` : "· 밝기·색·피부·배경"}</span>
        <span style={{ display: "flex", transform: open ? "rotate(90deg)" : undefined, color: C.sub }}><Icon name="chevron" size={14} /></span>
      </button>
      {open && (
        <div style={{ padding: "4px 12px 12px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {TABS.map((t) => <button key={t.id} type="button" onClick={() => setTab(t.id)} style={chip(tab === t.id)}>{t.name}</button>)}
          </div>

          {tab === "adj" && <AdjustBox bare adj={fx.adj} thumb={thumb} onChange={(a) => setFx({ ...fx, adj: a })} />}

          {tab === "skin" && (
            <>
              <Bar title="피부 보정" value={pct(fx.skin)} min={0} max={100} step={1} show={fx.skin ? `${pct(fx.skin)}` : "끔"}
                onChange={(x) => setFx({ ...fx, skin: x / 100 || undefined })} onReset={() => setFx({ ...fx, skin: undefined })} />
              <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>피부결만 부드럽고 화사하게 하고 눈·입·머리카락 선은 살려요. 30~50이 자연스러워요.</div>
              <Bar title="얼굴 갸름하게" value={pct(fx.slim)} min={0} max={100} step={1} show={fx.slim ? `${pct(fx.slim)}` : "끔"}
                onChange={(x) => setFx({ ...fx, slim: x / 100 || undefined })} onReset={() => setFx({ ...fx, slim: undefined })} />
              <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>턱·볼 아래쪽만 살짝 안쪽으로 당겨요. 배경이 “없음”이면 볼 옆 배경이 조금 휠 수 있어요 — 흐리게·사진으로일 때는 사람만 당겨요.</div>
              {(fx.slim || 0) > 0.001 && st.face === "loading" && <div style={{ fontSize: 12.5, color: C.sub }}>얼굴을 찾는 준비를 하고 있어요 (처음 한 번만 몇 초 걸려요)…</div>}
              {(fx.slim || 0) > 0.001 && st.face === "failed" && <div style={{ fontSize: 12.5, color: C.danger }}>이 PC에서는 얼굴 갸름하게를 켜지 못했어요.</div>}
            </>
          )}

          {tab === "bg" && (
            <>
              <div style={{ display: "flex", gap: 6 }}>
                {([["none", "없음"], ["blur", "흐리게"], ["image", "사진으로"]] as [CamBg, string][]).map(([id, name]) => (
                  <button key={id} type="button" onClick={() => setFx({ ...fx, bg: id === "none" ? undefined : id, blur: id === "blur" ? fx.blur ?? 0.6 : fx.blur })} style={chip(bg === id)}>{name}</button>
                ))}
              </div>
              {bg === "blur" && (
                <Bar title="흐림 정도" value={pct(fx.blur ?? 0.6)} min={0} max={100} step={1} show={`${pct(fx.blur ?? 0.6)}`}
                  onChange={(x) => setFx({ ...fx, blur: x / 100 })} onReset={() => setFx({ ...fx, blur: 0.6 })} />
              )}
              {bg === "image" && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
                    {BG_PRESETS.map((p) => {
                      const sel = (fx.bgPick || BG_PRESETS[0].id) === p.id;
                      return (
                        <button key={p.id} type="button" onClick={() => setFx({ ...fx, bgPick: p.id })}
                          style={{ padding: 0, border: `2px solid ${sel ? C.accent : "transparent"}`, borderRadius: 6, background: "transparent", cursor: "pointer", fontFamily: FONT, color: sel ? C.text : C.sub }}>
                          <img src={bgPresetThumb(p.id)} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block", borderRadius: 4 }} />
                          <div style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 0 2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.label}</div>
                        </button>
                      );
                    })}
                    {/* 내가 고른 색 — 누르면 이 색 배경, 색은 아래 줄에서 */}
                    {(() => {
                      const sel = fx.bgPick === "color";
                      const [a, b] = colorStops(fx.bgColor);
                      return (
                        <button type="button" onClick={() => setFx({ ...fx, bgPick: "color" })}
                          style={{ padding: 0, border: `2px solid ${sel ? C.accent : "transparent"}`, borderRadius: 6, background: "transparent", cursor: "pointer", fontFamily: FONT, color: sel ? C.text : C.sub }}>
                          <div style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 4, background: `radial-gradient(ellipse at 50% 42%, ${a}, ${b})` }} />
                          <div style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 0 2px" }}>색 고르기</div>
                        </button>
                      );
                    })()}
                    {mine.map((src, i) => {
                      const sel = picked === i;
                      return (
                        <div key={i} style={{ position: "relative" }}>
                          <button type="button" onClick={() => setFx({ ...fx, bgPick: `mine${i}` })}
                            style={{ width: "100%", padding: 0, border: `2px solid ${sel ? C.accent : "transparent"}`, borderRadius: 6, background: "transparent", cursor: "pointer", fontFamily: FONT, color: sel ? C.text : C.sub }}>
                            <img src={src} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block", borderRadius: 4 }} />
                            <div style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 0 2px" }}>내 사진 {i + 1}</div>
                          </button>
                          <button type="button" title="이 사진 지우기" onClick={() => {
                            removeCamFxImage(i);
                            // 고른 사진이 지워지면 첫 기본 배경, 뒤 사진을 골라 뒀으면 한 칸 앞으로
                            if (picked === i) setFx({ ...fx, bgPick: undefined });
                            else if (picked > i) setFx({ ...fx, bgPick: `mine${picked - 1}` });
                          }}
                            style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, padding: 0, borderRadius: 11, border: 0, background: "rgba(0,0,0,.7)", color: "#fff", fontSize: 14, lineHeight: "22px", cursor: "pointer" }}>×</button>
                        </div>
                      );
                    })}
                  </div>
                  {fx.bgPick === "color" && (
                    <ColorDots colors={COLOR_SWATCHES} value={fx.bgColor || COLOR_DEFAULT} onPick={(h) => setFx({ ...fx, bgPick: "color", bgColor: h })} />
                  )}
                  <input ref={file} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => {
                    const fl = e.target.files?.[0];
                    e.target.value = "";
                    if (!fl) return;
                    setErr("");
                    addCamFxImageFile(fl).then((i) => setFx({ ...fx, bg: "image", bgPick: `mine${i}` })).catch((x) => setErr(String((x as Error)?.message || x)));
                  }} />
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Btn small onClick={() => file.current?.click()} disabled={mine.length >= MY_MAX}><Icon name="image" size={14} />내 사진 넣기 ({mine.length}/{MY_MAX})</Btn>
                    {mine.length >= MY_MAX && <span style={{ fontSize: 12, color: C.dim }}>바꾸려면 ×로 하나 지워 주세요</span>}
                  </div>
                  {err && <div style={{ fontSize: 12.5, color: C.danger }}>{err}</div>}
                </>
              )}
              {bg !== "none" && (
                <>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" onClick={() => setFx({ ...fx, bgWay: undefined })} style={chip(fx.bgWay !== "cut")}>그라디언트로</button>
                    <button type="button" onClick={() => setFx({ ...fx, bgWay: "cut" })} style={chip(fx.bgWay === "cut")}>사람만 오려내기</button>
                  </div>
                  {fx.bgWay !== "cut" ? (
                    <>
                      <Bar title="들어오는 정도" value={pct(fx.fade ?? FADE_DEFAULT)} min={0} max={100} step={1} show={`${pct(fx.fade ?? FADE_DEFAULT)}`}
                        onChange={(x) => setFx({ ...fx, fade: x / 100 })} onReset={() => setFx({ ...fx, fade: undefined })} />
                      <Bar title="번지는 폭 (그라디언트 범위)" value={pct(fx.spread ?? SPREAD_DEFAULT)} min={0} max={100} step={1} show={`${pct(fx.spread ?? SPREAD_DEFAULT)}`}
                        onChange={(x) => setFx({ ...fx, spread: x / 100 })} onReset={() => setFx({ ...fx, spread: undefined })} />
                      <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>가운데는 실제 화면, 가장자리로 갈수록 배경이 번져 들어와요. 번지는 폭이 좁으면 경계가 또렷하고, 넓으면 길고 부드럽게 바뀌어요.</div>
                    </>
                  ) : (
                    <>
                      <Bar title="가장자리 부드럽게" value={pct(fx.edge ?? EDGE_DEFAULT)} min={0} max={100} step={1} show={`${pct(fx.edge ?? EDGE_DEFAULT)}`}
                        onChange={(x) => setFx({ ...fx, edge: x / 100 })} onReset={() => setFx({ ...fx, edge: undefined })} />
                      <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>머리·어깨 둘레에 뒤 벽 색이 남으면 올려 주세요. 너무 올리면 머리카락 끝이 깎여요.</div>
                    </>
                  )}
                </>
              )}
              <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.6 }}>사람과 배경은 이 PC 안에서만 나눠요. 카메라 영상이 밖으로 나가지 않아요.</div>
            </>
          )}

          {usesSeg && st.seg === "loading" && <div style={{ fontSize: 12.5, color: C.sub }}>사람·배경을 나누는 준비를 하고 있어요 (처음 한 번만 몇 초 걸려요)…</div>}
          {usesSeg && st.seg === "failed" && <div style={{ fontSize: 12.5, color: C.danger, lineHeight: 1.6 }}>이 PC에서는 피부·배경 효과를 켜지 못했어요. 필터·조정은 그대로 쓸 수 있어요.{camFxError && <span style={{ display: "block", color: C.dim, fontSize: 11.5 }}>({camFxError.slice(0, 120)})</span>}</div>}
          {usesSeg && st.seg === "ready" && st.slow && <div style={{ fontSize: 12.5, color: C.danger, lineHeight: 1.6 }}>이 PC에서는 피부·배경 효과가 조금 버거워요. 화면이 끊기면 효과를 줄이거나 꺼 주세요.</div>}

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Btn small onClick={() => setFx({ mirror: fx.mirror })} disabled={!on}>모두 처음대로</Btn>
            <span style={{ fontSize: 12.5, color: C.dim }}>보정한 모습 그대로 녹화돼요</span>
          </div>
        </div>
      )}
    </div>
  );
}
