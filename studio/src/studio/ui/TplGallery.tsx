"use client";
/**
 * 틀 고르기 (2026-12-19 사장님) — 첫 화면 [🏠 공실 영상] → 이 페이지. 큰 타일마다 영상 한 편이 계속 돈다.
 * 틀 하나 = 완성된 영상 한 편이라 섞지 않는다: 타일을 누르면 그 틀로 바로 시작.
 * 미리보기 글은 "영상 제목·위치" 같은 칸 이름만 (지어낸 매물 정보 넣지 않음), 사진은 Pixabay 견본 집 사진.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BODIES as ALL_BODIES, type TplPick } from "../tpl/index";
import { drawAt, fontsReady, loadFx, stopFx, timeline, totalOf, type FxMap, type Timeline } from "../tpl/render";
import { W, H, type ListingData, type TplScene } from "../tpl/types";
import { T, field } from "./theme";

const DEMO: ListingData = { title: "영상 제목 자리", deal: "거래", price: "가격", address: "위치", area: "00", floor: "층", rooms: "0", baths: "0", desc: "짧은 소개가 여기에 들어가요.", office: "사무소 이름", phone: "연락처" };
const PW = 640, PH = 360;

/** 견본 사진 (public/tpl-demo, Pixabay — 틀 미리보기 전용, 회원 영상에는 회원 사진만) */
const DEMO_PHOTOS = ["1_exterior", "2_living", "3_kitchen", "4_bedroom", "5_bath", "6_dining"];
function demoImages() {
  const map = new Map<number, HTMLImageElement>();
  DEMO_PHOTOS.forEach((n, i) => {
    const im = new Image();
    im.src = `/tpl-demo/${n}.jpg`;
    map.set(i + 1, im);
  });
  return map;
}
const DEMO_SCENES: TplScene[] = [
  { id: "d1", kind: "cover", media: 1 },
  { id: "d2", kind: "info", media: 6 },
  { id: "d3", kind: "photo", media: 2, media2: 6, head: "거실", line: "사진 설명 자리" },
  { id: "d4", kind: "photo", media: 3, head: "주방", line: "사진 설명 자리" },
  { id: "d5", kind: "photo", media: 4, head: "방", line: "사진 설명 자리" },
  { id: "d6", kind: "photo", media: 5, head: "욕실" },
  { id: "d7", kind: "gallery", media: 2 },
  { id: "d8", kind: "end", media: 1 },
];

export default function TplGallery({ group, onStart }: { group: string; onStart: (pk: TplPick) => void }) {
  const BODIES = useMemo(() => ALL_BODIES.filter((b) => b.group === group), [group]);
  const [q, setQ] = useState("");
  const imgs = useMemo(() => (typeof document !== "undefined" ? demoImages() : new Map()), []);
  const items = useMemo(() => BODIES.map((b) => ({ b, pk: { body: b.id } as TplPick, tl: timeline(DEMO_SCENES, { body: b.id }) })), [BODIES]);
  const shown = items.filter((it) => !q.trim() || `${it.b.name} ${it.b.desc}`.includes(q.trim()));
  return (
    <div>
      {items.length > 6 && (
        <div style={{ margin: "14px 0 18px" }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`틀 ${items.length}개 찾기`} style={{ ...field, width: 260, borderRadius: 999, padding: "8px 16px", fontSize: 14 }} />
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(560px, 1fr))", gap: 24, marginTop: 18 }}>
        {shown.map((it) => <Tile key={it.b.id} name={it.b.name} desc={it.b.desc} tl={it.tl} pk={it.pk} imgs={imgs} onClick={() => onStart(it.pk)} />)}
      </div>
      {!shown.length && <div style={{ padding: 40, textAlign: "center", color: T.sub }}>맞는 틀이 없어요.</div>}
    </div>
  );
}

function Tile({ name, desc, tl, pk, imgs, onClick }: { name: string; desc: string; tl: Timeline; pk: TplPick; imgs: Map<number, HTMLImageElement>; onClick: () => void }) {
  const [hov, setHov] = useState(false);
  return (
    <button type="button" onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)} title={`${name} 틀로 만들기`}
      style={{ padding: 0, border: 0, background: "transparent", cursor: "pointer", textAlign: "left", fontFamily: T.sans }}>
      <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", boxShadow: hov ? `0 0 0 3px ${T.accent}` : "0 1px 3px rgba(0,0,0,.08), 0 8px 24px rgba(0,0,0,.06)" }}>
        <Preview tl={tl} pk={pk} imgs={imgs} />
        {hov && <span style={{ position: "absolute", right: 12, bottom: 12, padding: "8px 16px", borderRadius: 999, background: T.accent, color: "#fff", fontSize: 14, fontWeight: 700 }}>이 틀로 만들기 →</span>}
      </div>
      <div style={{ padding: "10px 2px 0" }}>
        <div style={{ fontSize: 15.5, fontWeight: 700, color: hov ? T.accent : T.text }}>{name}</div>
        <div style={{ fontSize: 13, color: T.sub, marginTop: 3 }}>{desc} · {Math.round(totalOf(tl))}초 (사진 수에 따라 달라져요)</div>
      </div>
    </button>
  );
}

/** 움직이는 미리보기 — 화면에 보일 때만 돌고, 끝나면 처음부터 */
function Preview({ tl, pk, imgs }: { tl: Timeline; pk: TplPick; imgs: Map<number, HTMLImageElement> }) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = cv.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    let raf = 0, seen = true, ready = false, fx: FxMap | null = null, gone = false;
    void loadFx(pk, true).then((m) => { if (gone) stopFx(m); else fx = m; });
    const total = Math.max(0.1, totalOf(tl));
    const t0 = performance.now();
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    io.observe(c);
    void fontsReady().then(() => { ready = true; });
    const loop = (now: number) => {
      if (seen && ready) {
        const t = ((now - t0) / 1000) % (total + 0.8);
        g.setTransform(PW / W, 0, 0, PH / H, 0, 0);
        drawAt(g, tl, Math.min(t, total - 0.01), DEMO, pk, imgs, fx);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { gone = true; cancelAnimationFrame(raf); io.disconnect(); stopFx(fx); };
  }, [tl, pk, imgs]);
  return <canvas ref={cv} width={PW} height={PH} style={{ width: "100%", aspectRatio: "16 / 9", display: "block", background: "#fff" }} />;
}
