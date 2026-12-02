"use client";

// 공실열람 상세필터 — 앱 gongsilnews-app/src/components/FilterSheet.tsx 를 웹으로 옮김 (2026-11-30)
// 공실열람유형(세부 분류) → 거래유형 → 가격 → 면적 → 사용승인일 → 세대수 → 방/욕실 → 방향 → 층수 → 관리비
// → 주차여부 → 입주가능일 → 기타옵션 → 등록자 유형 → 중개보수 → 테마 키워드 / 경공매: 자산유형 · 감정가 · 최저입찰가 · 할인율 · 유찰 횟수 · 입찰 시작일
//  칸 하나만 열면 아래에서 올라오는 작은 창, ⚙ 상세검색은 화면 전체
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { comma } from "../_lib/num";
import RangeSlider from "./RangeSlider";
import { CATS, condOf, pillLabel, tradesOf, type CatKey, type CondKey } from "../_lib/gongsil";
import {
  APPRAISALS, AREA_MAX, BATHS, BID_COUNTS, BIDS, COMMISSIONS, DIRS, DISCOUNTS, EMPTY_FILTERS, FLOORS, MAINTS, MOVE_INS, OPTIONS,
  PARKINGS, PRICE_MAX, RENT_MAX, ROOMS, sectionsOf, START_DATES, THEMES, TRADES, UNITS, YEAR_MAX, YEAR_MIN, type Filters,
} from "../_lib/filters";
import { useNetworkSite } from "../_lib/site";

const BLUE = "#4b89ff";

// 지도 위 칸 하나만 열 때 · 칸 이름
export type SecKey = "pills" | "trade" | "price" | "area" | "year" | "units" | "roomBath" | "options" | "floor" | "appraisal" | "bid" | "discount" | "bidCount";
export const SEC_TITLE: Record<SecKey, string> = {
  pills: "분류", trade: "거래유형", price: "가격", area: "면적", year: "준공년도", units: "세대수", roomBath: "방/욕실", options: "옵션", floor: "층수",
  appraisal: "감정가", bid: "최저입찰가", discount: "할인율", bidCount: "유찰 횟수",
};
// 그 칸만 처음으로 되돌릴 값
const SEC_EMPTY: Record<Exclude<SecKey, "pills">, Partial<Filters>> = {
  trade: { trades: [] }, price: { saleMin: null, saleMax: null, depositMin: null, depositMax: null, rentMin: null, rentMax: null },
  area: { areaMin: null, areaMax: null }, year: { yearMin: null, yearMax: null }, units: { unitsMin: null, unitsMax: null },
  roomBath: { room: null, bath: null }, options: { options: [] }, floor: { floor: null },
  appraisal: { appraisalMin: null, appraisalMax: null }, bid: { bidMin: null, bidMax: null }, discount: { discount: 0 }, bidCount: { bidCount: "all" },
};

type Props = {
  open: boolean; cat: CatKey; value: Filters; pills: string[]; only?: SecKey | null;
  /** false 면 움직임 없이 바로 */ animate?: boolean;
  countFor: (f: Filters, pills: string[]) => number;
  onApply: (f: Filters, pills: string[]) => void; onClose: () => void;
};

export default function FilterSheet(p: Props) {
  if (!p.open) return null;
  const anim = p.animate === false ? "none" : "nwSlideUp .25s ease-out";
  if (p.only) {
    // 칸 하나 — 아래에서 올라오는 작은 창
    return createPortal(
      <div style={wrapFixed}>
        <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)" }} onClick={p.onClose} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "80%", display: "flex", flexDirection: "column", background: "#fff", borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: "hidden", animation: anim, paddingBottom: "env(safe-area-inset-bottom)" }}>
          <Body {...p} />
        </div>
      </div>
    , document.body);
  }
  return createPortal(
    <div style={{ ...wrapFixed, background: "#fff", display: "flex", flexDirection: "column", animation: anim }}>
      <Body {...p} />
    </div>
  , document.body);
}

// 화면 가운데 448px 칸 안에서, 아래 탭바보다 위에 덮는다
const wrapFixed: React.CSSProperties = { fontFamily: "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", letterSpacing: "-0.3px",  position: "fixed", top: 0, bottom: 0, left: 0, right: 0, margin: "0 auto", width: "100%", maxWidth: 448, zIndex: 300 };

function Body({ cat, value, pills, only, countFor, onApply, onClose }: Props) {
  const site = useNetworkSite(); // 홈페이지(손님용)에는 중개보수 거르기 없음 (2026-12-02)
  const show = (k: SecKey) => !only || only === k;
  const [f, setF] = useState<Filters>(value);
  const [pl, setPl] = useState<string[]>(pills);
  const set = (x: Partial<Filters>) => setF((cur) => ({ ...cur, ...x }));
  const auction = cat === "auction";
  const sec = sectionsOf(cat);
  const allPills = CATS[cat].pills;
  // 칸에 맞는 거래만 — 원룸투룸은 매매 빼고, 빌딩/건물 매매는 매매만
  const tradeList = tradesOf(cat, TRADES);
  const trades = f.trades.length ? f.trades : tradeList;

  const toggle = (arr: string[], x: string) => (arr.includes(x) ? arr.filter((y) => y !== x) : [...arr, x]);
  const priceSet = (k: [keyof Filters, keyof Filters], max: number) => (lo: number, hi: number) => set({ [k[0]]: lo <= 0 ? null : lo, [k[1]]: hi >= max ? null : hi } as Partial<Filters>);

  const reset = () => {
    if (!only) { setF(EMPTY_FILTERS); setPl(allPills); return; }
    if (only === "pills") setPl(allPills); else set(SEC_EMPTY[only]);
  };
  const count = countFor(f, pl);

  return (
    <>
      <div style={s.head}>
        <span style={s.title}>{only ? (only === "pills" && auction ? "자산유형" : SEC_TITLE[only]) : `${CATS[cat].name} 상세검색`}</span>
        <button onClick={onClose} style={{ background: "none", border: 0, fontSize: 22, color: "#6b7280", cursor: "pointer", padding: 0, lineHeight: 1 }} aria-label="닫기">✕</button>
      </div>
      <div style={{ flex: only ? "0 1 auto" : 1, minHeight: 0, overflowY: "auto", padding: `0 20px ${only ? 8 : 30}px` }}>
        {/* 아파트·오피스텔·상가 칸은 세부 분류를 숨긴다 */}
        {show("pills") && !CATS[cat].hidePills && <Sec title={auction ? "경·공매 자산유형" : "세부 분류"}>
          <div style={s.subBox}>
            <div style={s.step}>{auction ? "자산유형 선택" : `${CATS[cat].name} 중에서`}</div>
            <Grid>
              <Btn label={`전체${pl.length === allPills.length ? " ✓" : ""}`} on={pl.length === allPills.length} onPress={() => setPl(allPills)} />
              {allPills.map((x) => {
                const on = pl.length !== allPills.length && pl.includes(x);
                return <Btn key={x} label={pillLabel(x)} on={on} onPress={() => { const base = pl.length === allPills.length ? [] : pl; const n = toggle(base, x); setPl(n.length ? n : allPills); }} />;
              })}
            </Grid>
          </div>
        </Sec>}

        {auction ? (
          <>
            {show("appraisal") && <Sec title="감정가"><Grid><Btn label="전체" on={f.appraisalMin === null && f.appraisalMax === null} onPress={() => set({ appraisalMin: null, appraisalMax: null })} />{APPRAISALS.map((x) => <Btn key={x.label} label={x.label} on={f.appraisalMin === x.min && f.appraisalMax === x.max} onPress={() => set({ appraisalMin: x.min, appraisalMax: x.max })} />)}</Grid></Sec>}
            {show("bid") && <Sec title="최저입찰가"><Grid><Btn label="전체" on={f.bidMin === null && f.bidMax === null} onPress={() => set({ bidMin: null, bidMax: null })} />{BIDS.map((x) => <Btn key={x.label} label={x.label} on={f.bidMin === x.min && f.bidMax === x.max} onPress={() => set({ bidMin: x.min, bidMax: x.max })} />)}</Grid></Sec>}
            {show("discount") && <Sec title="할인율"><Grid><Btn label="전체" on={f.discount === 0} onPress={() => set({ discount: 0 })} />{DISCOUNTS.map((x) => <Btn key={x.label} label={x.label} on={f.discount === x.val} onPress={() => set({ discount: x.val })} />)}</Grid></Sec>}
            {show("bidCount") && <Sec title="유찰 횟수"><Grid><Btn label="전체" on={f.bidCount === "all"} onPress={() => set({ bidCount: "all" })} />{BID_COUNTS.map((x) => <Btn key={x.label} label={x.label} on={f.bidCount === x.val} onPress={() => set({ bidCount: x.val })} />)}</Grid></Sec>}
            {!only && <Sec title="입찰 시작일"><Grid><Btn label="전체" on={f.startDate === "all"} onPress={() => set({ startDate: "all" })} />{START_DATES.map((x) => <Btn key={x.label} label={x.label} on={f.startDate === x.val} onPress={() => set({ startDate: x.val })} />)}</Grid></Sec>}
          </>
        ) : (
          <>
            {show("trade") && tradeList.length > 1 && <Sec title="거래유형">
              <Grid>
                <Btn label={`전체${f.trades.length === 0 ? " ✓" : ""}`} on={f.trades.length === 0} onPress={() => set({ trades: [] })} />
                {tradeList.map((t) => <Btn key={t} label={t} on={f.trades.includes(t)} onPress={() => { const n = toggle(f.trades, t); set({ trades: n.length === tradeList.length ? [] : n }); }} />)}
              </Grid>
            </Sec>}
            {show("price") && <Sec title="가격">
              {trades.includes("매매") && <PriceRange label="매매가" lo={f.saleMin} hi={f.saleMax} max={PRICE_MAX} step={5000} onChange={priceSet(["saleMin", "saleMax"], PRICE_MAX)} />}
              {trades.some((t) => t !== "매매") && <PriceRange label="보증금" lo={f.depositMin} hi={f.depositMax} max={PRICE_MAX} step={5000} onChange={priceSet(["depositMin", "depositMax"], PRICE_MAX)} />}
              {trades.some((t) => t === "월세" || t === "단기") && <PriceRange label="월세" lo={f.rentMin} hi={f.rentMax} max={RENT_MAX} step={500} onChange={priceSet(["rentMin", "rentMax"], RENT_MAX)} />}
            </Sec>}
            {show("area") && <Sec title="면적" right={f.areaMin === null && f.areaMax === null ? "전체" : `${f.areaMin ?? 0}평 ~ ${f.areaMax === null ? "100평+" : `${f.areaMax}평`}`}>
              <RangeSlider min={0} max={AREA_MAX} step={5} low={f.areaMin ?? 0} high={f.areaMax ?? AREA_MAX} onChange={(a, b) => set({ areaMin: a <= 0 ? null : a, areaMax: b >= AREA_MAX ? null : b })} />
              <div style={s.ticks}>{["최소(0평)", "25평", "50평", "75평", "최대(100평+)"].map((t) => <span key={t} style={s.tick}>{t}</span>)}</div>
            </Sec>}
            {sec.year && show("year") && (
              <Sec title="사용승인일 (연식)" right={f.yearMin === null && f.yearMax === null ? "전체" : `${f.yearMin ?? YEAR_MIN}년 ~ ${f.yearMax ?? YEAR_MAX}년`}>
                <RangeSlider min={YEAR_MIN} max={YEAR_MAX} step={1} low={f.yearMin ?? YEAR_MIN} high={f.yearMax ?? YEAR_MAX} onChange={(a, b) => set({ yearMin: a <= YEAR_MIN ? null : a, yearMax: b >= YEAR_MAX ? null : b })} />
              </Sec>
            )}
            {sec.units && show("units") && <Sec title="세대수"><Grid><Btn label="전체" on={f.unitsMin === null && f.unitsMax === null} onPress={() => set({ unitsMin: null, unitsMax: null })} />{UNITS.map((x) => <Btn key={x.label} label={x.label} on={f.unitsMin === x.min && f.unitsMax === x.max} onPress={() => set({ unitsMin: x.min, unitsMax: x.max })} />)}</Grid></Sec>}
            {sec.roomBath && show("roomBath") && (
              <Sec title="방/욕실">
                <div style={s.sub}>방 개수</div>
                <Grid><Btn label="전체" on={f.room === null} onPress={() => set({ room: null })} />{ROOMS.map((x) => <Btn key={x.label} label={x.label} on={f.room === x.val} onPress={() => set({ room: x.val })} />)}</Grid>
                <div style={{ ...s.sub, marginTop: 12 }}>욕실 개수</div>
                <Grid><Btn label="전체" on={f.bath === null} onPress={() => set({ bath: null })} />{BATHS.map((x) => <Btn key={x.label} label={x.label} on={f.bath === x.val} onPress={() => set({ bath: x.val })} />)}</Grid>
              </Sec>
            )}
            {sec.direction && !only && <Sec title="방향"><Grid><Btn label="전체" on={f.directions.length === 0} onPress={() => set({ directions: [] })} />{DIRS.map((d) => <Btn key={d} label={d} on={f.directions.includes(d)} onPress={() => set({ directions: toggle(f.directions, d) })} />)}</Grid></Sec>}
            {sec.floor && show("floor") && <Sec title="층수"><Grid><Btn label="전체" on={!f.floor} onPress={() => set({ floor: null })} />{FLOORS.map((x) => <Btn key={x} label={x} on={f.floor === x} onPress={() => set({ floor: x })} />)}</Grid></Sec>}
            {sec.maint && !only && <Sec title="관리비"><Grid><Btn label="전체" on={f.maintMax === null} onPress={() => set({ maintMax: null })} />{MAINTS.map((x) => <Btn key={x.label} label={x.label} on={f.maintMax === x.val} onPress={() => set({ maintMax: x.val })} />)}</Grid></Sec>}
            {!only && <Sec title="주차여부"><Grid><Btn label="전체" on={f.parkings.length === 0} onPress={() => set({ parkings: [] })} />{PARKINGS.map((x) => <Btn key={x} label={x} on={f.parkings.includes(x)} onPress={() => set({ parkings: toggle(f.parkings, x) })} />)}</Grid></Sec>}
            {!only && <Sec title="입주가능일"><Grid><Btn label="전체" on={!f.moveIn} onPress={() => set({ moveIn: null })} />{MOVE_INS.map((x) => <Btn key={x.label} label={x.label} on={f.moveIn === x.val} onPress={() => set({ moveIn: x.val })} />)}</Grid></Sec>}
            {sec.options && show("options") && <Sec title="기타옵션"><Grid>{OPTIONS[condOf(cat) as Exclude<CondKey, "auction">].map((x) => <Btn key={x} label={x} on={f.options.includes(x)} onPress={() => set({ options: toggle(f.options, x) })} />)}</Grid></Sec>}
            {!only && <Sec title="등록자 유형"><Grid><Btn label="전체" on={!f.ownerRole} onPress={() => set({ ownerRole: null })} /><Btn label="일반인" on={f.ownerRole === "USER"} onPress={() => set({ ownerRole: f.ownerRole === "USER" ? null : "USER" })} /><Btn label="부동산" on={f.ownerRole === "REALTOR"} onPress={() => set({ ownerRole: f.ownerRole === "REALTOR" ? null : "REALTOR" })} /></Grid></Sec>}
            {!only && !site && <Sec title="중개보수"><Grid><Btn label="전체" on={!f.commission} onPress={() => set({ commission: null })} />{COMMISSIONS.map((x) => <Btn key={x.label} label={x.label} on={f.commission === x.val} onPress={() => set({ commission: f.commission === x.val ? null : x.val })} />)}</Grid></Sec>}
            {!only && <Sec title="테마 키워드">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{THEMES.map((t) => {
                const on = f.themes.includes(t);
                return <button key={t} onClick={() => set({ themes: toggle(f.themes, t) })} style={{ padding: "7px 12px", borderRadius: 16, border: on ? "1.5px solid #10b981" : "1px solid #e5e7eb", background: on ? "#d1fae5" : "#f9fafb", fontSize: 13.5, color: on ? "#065f46" : "#000", fontWeight: on ? 700 : 400, cursor: "pointer", fontFamily: "inherit" }}>{t}</button>;
              })}</div>
            </Sec>}
          </>
        )}
      </div>
      <div style={s.foot}>
        <button style={s.reset} onClick={reset}>↻ 초기화</button>
        <button style={s.apply} onClick={() => onApply(f, pl)}>적용하기 ({count}개)</button>
      </div>
    </>
  );
}

function Btn({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <button onClick={onPress} style={{ padding: "11px 4px", borderRadius: 8, border: on ? `1.5px solid ${BLUE}` : "1px solid #e5e7eb", background: on ? "#eef4ff" : "#fff", fontSize: 13.5, fontWeight: on ? 700 : 500, color: on ? BLUE : "#000", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", cursor: "pointer", fontFamily: "inherit", minWidth: 0 }}>{label}</button>
  );
}
function Grid({ children }: { children: React.ReactNode }) { return <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>{children}</div>; }
function Sec({ title, right, children }: { title: string; right?: string; children: React.ReactNode }) {
  return <div style={s.sec}><div style={s.secHead}><span style={s.secTitle}>{title}</span>{!!right && <span style={s.secRight}>{right}</span>}</div>{children}</div>;
}
const won = (m: number) => (m >= 10000 ? `${(m / 10000).toFixed(m % 10000 ? 1 : 0)}억` : `${comma(m)}만`);
function PriceRange({ label, lo, hi, max, step, onChange }: { label: string; lo: number | null; hi: number | null; max: number; step: number; onChange: (lo: number, hi: number) => void }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={s.secHead}><span style={{ ...s.sub, marginBottom: 0 }}>{label}</span><span style={s.secRight}>{lo === null && hi === null ? "전체" : `${lo === null ? "최소" : won(lo)} ~ ${hi === null ? "최대" : won(hi)}`}</span></div>
      <RangeSlider min={0} max={max} step={step} low={lo ?? 0} high={hi ?? max} onChange={onChange} />
      <div style={s.ticks}>{(max === RENT_MAX ? ["최소", "20만", "50만", "150만", "최대"] : ["최소", "1억", "5억", "15억", "최대"]).map((t) => <span key={t} style={s.tick}>{t}</span>)}</div>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  head: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", borderBottom: "1px solid #e5e7eb", flexShrink: 0 },
  title: { fontSize: 17, fontWeight: 800, color: "#111" },
  sec: { padding: "20px 0", borderBottom: "1px solid #f3f4f6" },
  secHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  secTitle: { fontSize: 15, fontWeight: 800, color: "#111" },
  secRight: { fontSize: 13, fontWeight: 800, color: "#1a4282" },
  step: { fontSize: 12.5, fontWeight: 700, color: "#6b7280", marginBottom: 8 },
  sub: { fontSize: 14, fontWeight: 700, color: "#111", marginBottom: 8 },
  subBox: { marginTop: 14, background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 },
  ticks: { display: "flex", justifyContent: "space-between", marginTop: 2 },
  tick: { fontSize: 11, color: "#64748b", fontWeight: 600 },
  foot: { display: "flex", gap: 12, padding: "12px 20px 14px", borderTop: "1px solid #e5e7eb", flexShrink: 0, background: "#fff" },
  reset: { width: 100, height: 50, borderRadius: 10, background: "#f3f4f6", border: 0, fontWeight: 700, color: "#374151", fontSize: 15, cursor: "pointer", fontFamily: "inherit" },
  apply: { flex: 1, height: 50, borderRadius: 10, background: "#1a73e8", border: 0, fontWeight: 800, color: "#fff", fontSize: 16, cursor: "pointer", fontFamily: "inherit" },
};
