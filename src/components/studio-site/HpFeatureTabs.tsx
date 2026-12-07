"use client";

import React from "react";

/**
 * 공실홈페이지 핵심 특징 (위 카드 4장 칸을 합침, 2026-12-08) — 왼쪽 기능 목록을 누르면 오른쪽에 PC · 휴대폰 실제 화면 (2026-12-08 사장님: 부기사 "주요 기능" 모양)
 * 화면은 실제 회원 공실홈페이지(buildon.gongsilnews.com)를 찍은 것 — public/studio-shots/hp-feat/
 */
const FEATS = [
  {
    key: "map",
    name: "지도 시세 · 매물 검색",
    sub: "시세 · 경매 · 분양 정보까지",
    title: "익숙한 지도 화면에서 시세와 매물을 한눈에",
    desc: "전국 아파트 · 오피스텔 · 빌라 시세와 경매 · 공매, 분양 정보가 자동 업데이트되고, 지도에서 동네 시세와 공실을 함께 보며 원하는 매물을 쉽게 찾습니다.",
    icon: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  },
  {
    key: "home",
    name: "디자인을 내 맘대로",
    sub: "상호 · 로고 · 첫 화면",
    title: "우리 사무소다운 PC · 모바일 홈페이지",
    desc: "상호와 로고, 첫 화면 사진만 넣으면 PC와 휴대폰에서 모두 보기 좋은 홈페이지가 완성됩니다.",
    icon: <><path d="M4 20l4-1 11-11-3-3L5 16z" /><path d="M14 6l3 3" /></>,
  },
  {
    key: "listings",
    name: "추천물건",
    sub: "내 매물을 조건으로 검색",
    title: "내가 등록한 공실이 추천물건으로 자동 게시",
    desc: "공실뉴스에 등록한 공실이 홈페이지 추천물건에 바로 올라가고, 손님은 종류 · 거래 · 금액으로 골라 봅니다.",
    icon: <><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></>,
  },
  {
    key: "network",
    name: "공실네트워크",
    sub: "공동중개 · 임대인 물건",
    title: "공동중개 매물까지 내 홈페이지에",
    desc: "공실네트워크의 공동중개 · 임대인 물건이 종류별로 자동 업데이트되어, 내 매물이 적어도 홈페이지가 풍성합니다.",
    icon: <><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="m10.8 7.2-4.6 8.6M13.2 7.2l4.6 8.6M7.5 18h9" /></>,
  },
  {
    key: "news",
    name: "기사 · 칼럼",
    sub: "내가 쓴 공실뉴스 기사",
    title: "내 기사가 홈페이지에 자동으로 실립니다",
    desc: "공실뉴스에 쓴 기사와 칼럼이 홈페이지 기사 · 칼럼 칸에 자동으로 모여, 전문가다운 사무소로 보입니다.",
    icon: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  },
  {
    key: "intake",
    name: "물건 접수",
    sub: "집주인이 휴대폰으로 매물 등록",
    title: "집주인이 모바일로 매물을 맡기면 바로 접수",
    desc: "집주인이 휴대폰으로 내놓을 물건을 적어 보내면 대표님께 바로 접수되어, 전화 · 문자로 받아 적을 일이 줄어듭니다.",
    icon: <><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4M12 11v6M9 14h6" /></>,
  },
];

const CSS = `
.hpf{max-width:1120px;margin:0 auto;padding:20px 24px 110px;text-align:left}
.hpf .k{font-size:15px;font-weight:800;color:#1d84e8;margin-bottom:14px}
.hpf .k::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#1d84e8;margin-right:8px;vertical-align:middle}
.hpf h2{font-size:clamp(24px,3.2cqw,36px);font-weight:900;letter-spacing:-.04em;color:#1f1714;margin:0 0 14px;line-height:1.3}
.hpf .sub{font-size:16.5px;color:#5b524d;margin:0 0 40px}
.hpf .body{display:grid;grid-template-columns:330px 1fr;gap:20px;align-items:start}
.hpf .list{display:flex;flex-direction:column;gap:10px}
.hpf .it{position:relative;display:flex;align-items:center;gap:14px;width:100%;text-align:left;background:#fff;border:1px solid #e5e9f0;border-radius:14px;padding:14px 16px;cursor:pointer;font:inherit;transition:background .15s,border-color .15s}
.hpf .it:hover{border-color:#b6d8f7}
.hpf .it .ic{flex:none;width:40px;height:40px;border-radius:10px;background:#eaf4fe;color:#1d84e8;display:flex;align-items:center;justify-content:center}
.hpf .it b{display:block;font-size:15.5px;font-weight:800;color:#1f1714;letter-spacing:-.02em}
.hpf .it small{display:block;font-size:12.5px;color:#7a828f;margin-top:2px}
.hpf .it.on{background:#1d84e8;border-color:#1d84e8;box-shadow:0 12px 26px rgba(29,132,232,.28)}
.hpf .it.on .ic{background:#fff}
.hpf .it.on b{color:#fff}
.hpf .it.on small{color:rgba(255,255,255,.85)}
.hpf .it.on::after{content:"";position:absolute;right:-7px;top:50%;width:14px;height:14px;background:#1d84e8;transform:translateY(-50%) rotate(45deg);border-radius:2px}
.hpf .view{background:#fff;border:1px solid #e5e9f0;border-radius:22px;overflow:hidden;box-shadow:0 16px 40px rgba(15,23,42,.06)}
.hpf .stage{position:relative;background:linear-gradient(180deg,#eaf4fe,#f6f8fc);padding:40px 90px 44px 40px}
.hpf .pc{background:#1f2937;border-radius:14px;padding:22px 8px 8px;position:relative;box-shadow:0 18px 40px rgba(15,23,42,.2)}
.hpf .pc::before{content:"";position:absolute;top:8px;left:12px;width:30px;height:6px;background:radial-gradient(circle,#6b7280 2.5px,transparent 3px) 0 0/10px 6px repeat-x}
.hpf .pc img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:4px}
.hpf .mo{position:absolute;right:34px;bottom:26px;width:24%;max-width:170px;background:#111827;border-radius:24px;padding:7px;box-shadow:0 18px 40px rgba(15,23,42,.28)}
.hpf .mo img{display:block;width:100%;aspect-ratio:9/18.5;object-fit:cover;object-position:top;border-radius:18px}
.hpf .txt{padding:24px 28px 28px}
.hpf .txt b{display:block;font-size:20px;font-weight:900;color:#1f1714;letter-spacing:-.03em;margin-bottom:8px}
.hpf .txt p{margin:0;font-size:14.5px;color:#5b6472;line-height:1.65}
@container (max-width:860px){.hpf{padding:16px 20px 72px}.hpf .sub{font-size:15px;margin-bottom:24px}.hpf .body{grid-template-columns:1fr}.hpf .list{flex-direction:row;overflow-x:auto;gap:8px;padding-bottom:4px}.hpf .it{flex:none;width:auto;padding:10px 12px}.hpf .it small{display:none}.hpf .it .ic{width:30px;height:30px}.hpf .it.on::after{display:none}.hpf .stage{padding:22px 60px 26px 18px}.hpf .mo{right:14px;bottom:16px;width:30%;border-radius:16px;padding:4px}.hpf .mo img{border-radius:12px}.hpf .txt{padding:18px}.hpf .txt b{font-size:17px}}
`;

export default function HpFeatureTabs() {
  const [on, setOn] = React.useState(0);
  const f = FEATS[on];
  return (
    <section className="hpf">
      <style>{CSS}</style>
      <div className="k">핵심 특징</div>
      <h2>홈페이지 하나로 홍보부터 공실 관리까지</h2>
      <p className="sub">공실 홍보와 손님 문의, 공동중개 매물까지 한 곳에서 관리하세요. 기능을 누르면 실제 PC · 휴대폰 화면을 볼 수 있어요.</p>
      <div className="body">
        <div className="list" role="tablist">
          {FEATS.map((x, i) => (
            <button key={x.key} type="button" role="tab" aria-selected={i === on} className={"it" + (i === on ? " on" : "")} onClick={() => setOn(i)}>
              <span className="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{x.icon}</svg></span>
              <span><b>{x.name}</b><small>{x.sub}</small></span>
            </button>
          ))}
        </div>
        <div className="view">
          <div className="stage">
            <div className="pc">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/studio-shots/hp-feat/${f.key}-pc.webp`} alt={`${f.name} — 공실홈페이지 PC 화면`} />
            </div>
            <div className="mo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/studio-shots/hp-feat/${f.key}-mo.webp`} alt={`${f.name} — 공실홈페이지 휴대폰 화면`} />
            </div>
          </div>
          <div className="txt"><b>{f.title}</b><p>{f.desc}</p></div>
        </div>
      </div>
      {/* 다음 화면 미리 받아 두기 — 눌렀을 때 바로 바뀌게 */}
      <div style={{ display: "none" }} aria-hidden="true">
        {FEATS.map((x) => (
          // eslint-disable-next-line @next/next/no-img-element
          <React.Fragment key={x.key}><img src={`/studio-shots/hp-feat/${x.key}-pc.webp`} alt="" /><img src={`/studio-shots/hp-feat/${x.key}-mo.webp`} alt="" /></React.Fragment>
        ))}
      </div>
    </section>
  );
}
