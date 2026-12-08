"use client";

import React from "react";
import AutoVideo from "./AutoVideo";
import { useStartHref } from "./useStartHref";
import Link from "next/link";
import StudioPriceTable from "./StudioPriceTable";
import HpFeatureTabs from "./HpFeatureTabs";
import HpCompare from "./HpCompare";

/**
 * 공실뉴스부동산 · PRO 소개 (/newsrealty, 2026-11-04 사장님: 공실마케팅 studio → 공실뉴스부동산 PRO, 영상편집·앱 설치 빼고 웹으로)
 *  예전 공실마케팅 소개 (/marketing) — 브루(vrew.ai)식: 섹션마다 큰 제목 한 줄 · 설명 두 줄 · 버튼 · 큰 그림 하나 (2026-10-26 사장님)
 * 그림·시연 영상 자리는 비워 둔다 (<Shot>) — 실제 앱에서 찍은 화면으로 채운다. 지어낸 화면·숫자·후기 넣지 않음.
 * 색은 공실마케팅 앱 아이콘에서: 짙은 블랙·밤색 바탕 + 오렌지 버튼 (2026-10-26 사장님). ACCENT 만 바꾸면 전체가 바뀐다.
 */
const ACCENT = "#e8890c";
const ACCENT_SOFT = "#fdf4e7";
const CSS = `
.sv{container-type:inline-size;font-family:"Pretendard Variable","Pretendard",-apple-system,sans-serif;color:#111827;background:#fff;word-break:keep-all}
.sv-sec{max-width:1120px;margin:0 auto;padding:120px 24px 0;text-align:center}
.sv-kicker{font-size:20px;font-weight:700;color:#6b7280;margin:0 0 14px}
.sv-h1{font-size:clamp(34px,5.6cqw,68px);line-height:1.2;font-weight:900;letter-spacing:-0.03em;margin:0 0 28px}
.sv-h2{font-size:clamp(26px,3.6cqw,42px);line-height:1.3;font-weight:900;letter-spacing:-0.02em;margin:0 0 18px}
.sv-p{font-size:18px;line-height:1.75;color:#4b5563;margin:0 auto 32px;max-width:680px}
.sv-p b{color:${ACCENT}}
.sv-btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
.sv-cmp{max-width:860px;margin:8px auto 0;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;text-align:left}
.sv-cmp .h,.sv-cmp .r{display:grid;grid-template-columns:1.3fr 1fr 1.4fr;align-items:center}
.sv-cmp .h{background:#f9fafb;font-size:15px;font-weight:800;color:#374151}
.sv-cmp .h span,.sv-cmp .r span{padding:14px 20px}
.sv-cmp .r{border-top:1px solid #f1f5f9;font-size:15px;color:#4b5563}
.sv-cmp .r .t{font-weight:700;color:#111827}
.sv-cmp .pro{background:${ACCENT_SOFT};color:#111827;font-weight:700}
.sv-cmp .h .pro{color:${ACCENT}}
.sv-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:150px;height:58px;padding:0 28px;border-radius:10px;font-size:17px;font-weight:700;text-decoration:none;transition:all .15s}
.sv-btn.solid{background:${ACCENT};color:#fff;border:1px solid ${ACCENT}}
.sv-btn.solid:hover{filter:brightness(1.12)}
.sv-btn.big{height:68px;padding:0 44px;border-radius:14px;font-size:20px;font-weight:800;gap:10px}
.sv-btn.line{background:#fff;color:${ACCENT};border:1px solid ${ACCENT}}
.sv-btn.line:hover{background:${ACCENT_SOFT}}
.sv-link{display:inline-block;margin-top:18px;font-size:16px;color:${ACCENT};text-decoration:underline}
.sv-shot{margin:56px auto 0;width:100%;border-radius:18px;background:repeating-linear-gradient(45deg,#f3f4f6,#f3f4f6 14px,#eef0f3 14px,#eef0f3 28px);border:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:15px;font-weight:600}
.sv-img{display:block;margin:56px auto 0;width:100%;height:auto;border-radius:14px;border:1px solid #e5e7eb;box-shadow:0 24px 60px rgba(31,23,20,.16)}
.sv-band{background:${ACCENT_SOFT};margin-top:120px;padding-bottom:120px}
.sv-band.tight{padding-bottom:64px}.sv-band.tight>.sv-sec{padding-top:64px} /* "부동산 마케팅을 함께 합니다" 칸 위아래 여백 줄임 (2026-12-07 사장님: "너무 넓어") */
.sv-band.top{margin-top:0} /* 세부 페이지 맨 위 결과 띠 (2026-12-07) */
/* 세부 페이지 맨 위 — 직방 상품소개처럼 색 띠 · 왼쪽 큰 글 · 오른쪽 사진이 띠 바닥에 (2026-12-07 사장님: "가독성 있게" → 진한 주황 + 흰 글) */
.sv-band.top{background:#33261f;padding-bottom:0;overflow:hidden} /* 진한 밤색 (2026-12-07 사장님: "너무 오렌지") */
.sv-band.top .sv-sec{max-width:1120px;display:grid;grid-template-columns:1fr 1.1fr;column-gap:56px;align-items:start;text-align:left;padding:84px 24px 84px}
.sv-band.top .sv-sec>*{grid-column:1}
.sv-band.top .sv-res,.sv-band.top .sv-res .box{display:contents}
.sv-band.top .vid{grid-column:2;grid-row:1/span 8;align-self:center;border-radius:18px;box-shadow:0 24px 50px rgba(0,0,0,.25)} /* 왼쪽 글 높이의 가운데 (2026-12-07 사장님: 균형) */
.sv-band.top .vid.laptop{border-radius:0;box-shadow:none;width:100%;height:auto;filter:drop-shadow(0 24px 36px rgba(0,0,0,.25))} /* SNS 히어로 노트북 그림 (2026-12-07) */
.sv-band.top .vid.cut{align-self:end;margin-bottom:-84px} /* 누끼 강사 — 녹색 칸 바닥에 붙임 (2026-12-08 사장님) */
@container (max-width:860px){.sv-band.top .vid.cut{margin-bottom:-56px}}
.sv-band.top .tags{display:flex;align-items:center;gap:10px;margin-bottom:24px}
.sv-band.top .tags span{font-size:16px;font-weight:900;color:#fff;letter-spacing:-.02em}
.sv-band.top .tags span+span{background:#e0531f;border-radius:6px;padding:4px 10px}
.sv-band.top .sv-h2{color:#fff;font-size:clamp(34px,4.6cqw,58px);line-height:1.25;margin:0 0 24px}
.sv-band.top .sv-p{color:#fff;opacity:.95;font-size:18px;margin:0 0 28px;max-width:none}
.sv-band.top .sv-p b{color:#fff}
.sv-band.top .chips{display:flex;flex-wrap:wrap;gap:8px;margin:0}
.sv-band.top .chip{flex-direction:row;align-items:center;gap:8px;padding:9px 15px;border:0;border-radius:999px;font-size:14.5px}
.sv-band.top .chip img.logo{width:20px;height:20px}
.sv-band.top .chip svg{width:18px;height:18px}
.sv-band.top .msg{text-align:left;color:#fff;font-size:17px;margin:24px 0 0}
.sv-band.top .msg .ar,.sv-band.top .msg b{color:#f6a54a}
.sv-band.top .sv-sec>p[style]{color:rgba(255,255,255,.8)!important;text-align:left!important;margin:16px 0 0!important}
/* 공실홈페이지는 하늘색 · 파란색 (2026-12-07 사장님) */
.sv-band.top.blue{background:linear-gradient(135deg,#1d6fe0,#2f9bf0)}
.sv-band.top.blue .tags span+span{background:#fff;color:#1d6fe0}
.sv-band.top.blue .msg .ar,.sv-band.top.blue .msg b{color:#fff6b0}
/* 공실스터디는 녹색 — 부동산특강 페이지 색과 같은 계열 (2026-12-07 사장님) */
.sv-phero{position:relative;min-height:620px;background-size:cover;background-position:center;display:flex;align-items:center;overflow:hidden} /* 공실스터디 첫 칸 — 사진 가득 (2026-12-08 사장님) */
.sv-phero::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,20,14,.86) 0%,rgba(10,20,14,.7) 42%,rgba(10,20,14,.35) 100%)}
.sv-phero .in{position:relative;width:100%;max-width:1120px;margin:0 auto;padding:72px 24px;color:#fff}
.sv-phero .kick{margin:0;font-size:20px;font-weight:700;opacity:.92} /* 조금 더 크게 (2026-12-08 사장님, 전: 14px) */
.sv-phero .tags{display:flex;align-items:center;gap:10px;margin-bottom:24px}.sv-phero .tags span{font-size:16px;font-weight:900;color:#fff;letter-spacing:-.02em}.sv-phero .tags span+span{background:#fff;color:#0f7a4c;border-radius:6px;padding:4px 10px} /* 제목 위 딱지 (2026-12-08) */
.sv-phero .mock .pcap{position:absolute;left:calc(109% + 64px);top:calc(100% + 46px);margin:0;line-height:28px;white-space:nowrap;font-size:13px;font-weight:600;color:rgba(255,255,255,.78);text-shadow:0 1px 6px rgba(0,0,0,.6)} /* 배경 사진 설명 (2026-12-08) */
.sv-phero h1{margin:0;font-size:clamp(36px,5.2cqw,60px);line-height:1.22;font-weight:900;letter-spacing:-.035em}
.sv-phero h1 em{font-style:normal;color:#9be37a}
.sv-phero .lead{margin:30px 0 0;font-size:18px;line-height:1.9;opacity:.95;word-break:keep-all}
.sv-phero .go{display:inline-flex;align-items:center;gap:22px;margin-top:40px;padding:16px 22px;background:#2f8a4e;color:#fff;font-size:15px;font-weight:800;border-radius:4px;text-decoration:none}
.sv-phero .go:hover{background:#277a43}
@container (max-width:860px){.sv-phero{min-height:0}.sv-phero .in{padding:56px 22px 150px}.sv-phero h1{font-size:34px}.sv-phero .lead{font-size:16px}}
.sv-band.top .vid.hp-devs{position:relative;border-radius:0;box-shadow:none;padding:0 15% 7% 0} /* 공실홈페이지 첫 칸 — 노트북 + 휴대폰 (2026-12-08 사장님) */
.hp-devs .pc{display:block;width:100%;height:auto;filter:drop-shadow(0 24px 36px rgba(0,0,0,.28))}
.hp-devs .mo{position:absolute;right:0;bottom:0;width:27%;aspect-ratio:9/19;background:#111;border-radius:22px;padding:6px;box-shadow:0 24px 40px rgba(0,0,0,.35)}
.hp-devs .mo img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:17px}
.hp-devs .dcap{position:absolute;top:calc(100% + 14px);text-align:center;font-size:19px;line-height:28px;font-weight:500;color:#fff;letter-spacing:-.02em;white-space:nowrap} /* SNS 첫 칸 기기 이름 (2026-12-08) */
.hp-devs .pc-cap{left:0;width:85%}
.hp-devs .mo-cap{right:0;width:27%}
.sv-phero .mock{position:absolute;left:calc(50% + 22px);top:50%;transform:translateY(-60%);width:min(520px,41%);z-index:1} /* 공실스터디 첫 칸 노트북+휴대폰 (2026-12-08) */
.sv-phero .mock .lap .scr{background:#111;border-radius:14px 14px 0 0;padding:10px 10px 12px;box-shadow:0 30px 60px rgba(0,0,0,.45)}
.sv-phero .mock .lap .scr img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:4px}
.sv-phero .mock .lap .base{height:14px;margin:0 -7%;background:linear-gradient(#d9dbe0,#a9adb5);border-radius:0 0 14px 14px;box-shadow:0 14px 24px rgba(0,0,0,.4)}
.sv-phero .mock .ph{position:absolute;right:-9%;bottom:-10%;width:26%;aspect-ratio:9/19.5;background:#111;border-radius:20px;padding:5px;box-shadow:0 24px 44px rgba(0,0,0,.5)}
.sv-phero .mock .ph img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:16px}
.sv-phero .mock .mcap{position:absolute;left:0;right:-9%;top:calc(100% + 46px);margin:0;line-height:28px;text-align:center;font-size:19px;font-weight:500;color:#fff;letter-spacing:-.02em;text-shadow:0 2px 12px rgba(0,0,0,.5)} /* 모형 아래 글씨 (2026-12-08 사장님) */
@container (max-width:860px){.sv-phero{flex-direction:column}.sv-phero .in{padding-bottom:36px}.sv-phero .mock{position:relative;left:auto;top:auto;transform:none;width:78%;margin:0 auto 56px}.sv-phero .mock .mcap{position:static;margin-top:60px;font-size:18px}.sv-phero .mock .pcap{position:static;margin-top:6px;text-align:center}}
.sv-faq{max-width:1120px;margin:0 auto;padding:110px 24px;display:grid;grid-template-columns:380px 1fr;gap:56px;text-align:left} /* 공실스터디 자주 묻는 질문 (2026-12-08) */
.sv-faq .k{font-size:12px;font-weight:800;letter-spacing:.12em;color:#6b7280}
.sv-faq h2{margin:14px 0 0;font-size:clamp(28px,3.4cqw,40px);font-weight:900;letter-spacing:-.04em;color:#111827}
.sv-faq .hd p{margin:22px 0 0;font-size:16px;color:#4b5563}
.sv-faq .list{border-top:1px solid #e5e7eb}
.sv-faq .it{border-bottom:1px solid #e5e7eb}
.sv-faq .it button{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:26px 4px;cursor:pointer;font-size:17px;font-weight:700;color:#111827}
.sv-faq .it button i{font-style:normal;font-size:22px;font-weight:400;color:#6b7280}
.sv-faq .it.on button span{color:#0f7a4c}
.sv-faq .it p{margin:-6px 0 26px;padding:0 4px;font-size:15.5px;line-height:1.85;color:#4b5563;word-break:keep-all}
@container (max-width:860px){.sv-faq{grid-template-columns:1fr;gap:28px;padding:72px 22px}.sv-faq .it button{font-size:16px;padding:20px 2px}}
.sv-band.top.green{background:linear-gradient(135deg,#0f7a4c,#1fa463)}
.sv-band.top.green .tags span+span{background:#fff;color:#0f7a4c}
.sv-band.top.green .msg .ar,.sv-band.top.green .msg b{color:#fff6b0}
/* SNS 마케팅 자동화는 주황 — 다른 두 장처럼 진한 색에서 밝은 색으로 (2026-12-07 사장님) */
.sv-band.top.orange{background:linear-gradient(135deg,#d9661f,#f39a2e)}
.sv-band.top.orange .tags span+span{background:#fff;color:#d9661f}
.sv-band.top.orange .msg .ar,.sv-band.top.orange .msg b{color:#fff6b0}
@container (max-width:860px){.sv-band.top .sv-sec{grid-template-columns:1fr;padding-top:56px}.sv-band.top .sv-sec{padding-bottom:56px}.sv-band.top .vid{grid-column:1;grid-row:auto;order:9;margin-top:32px;border-radius:14px}.sv-band.top .sv-h2{font-size:32px}.sv-band.top .sv-p{font-size:16px}}
.sv-band-y{background:#FFF8E6;margin-top:120px;padding:0 0 120px}
.sv-band-y .sv-card{background:#fff;box-shadow:0 6px 20px rgba(120,90,20,.06)}
.sv-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:48px;text-align:left}
.sv-step{background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px}
.sv-step .n{width:38px;height:38px;border-radius:50%;background:${ACCENT};color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;margin-bottom:16px}
.sv-step .t{font-size:20px;font-weight:800;margin-bottom:8px}
.sv-step .d{font-size:15.5px;line-height:1.7;color:#4b5563}
.sv-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin-top:56px;text-align:center}
.sv-grid.five{grid-template-columns:repeat(6,1fr)}.sv-grid.five .sv-card{grid-column:span 2}.sv-grid.five .sv-card:nth-child(4){grid-column:2/span 2}
.sv-card{background:#fafafa;border-radius:20px;padding:36px 28px 34px}
.sv-card .ic{height:64px;display:flex;align-items:center;justify-content:center;margin-bottom:24px};color:${ACCENT};display:flex;align-items:center;justify-content:center;margin-bottom:16px}
.sv-card .t{font-size:21px;font-weight:800;margin-bottom:14px}
.sv-card .d{font-size:16px;line-height:1.8;color:#4b5563;white-space:pre-line}
.sv-cases{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:48px}
.sv-case .sv-shot{margin:0 0 14px}
.sv-case .t{font-size:19px;font-weight:800;text-align:left}
.sv-case .d{font-size:15px;line-height:1.6;color:#4b5563;text-align:left;margin-top:8px}
.sv-price{display:grid;grid-template-columns:repeat(2,1fr);gap:18px;max-width:720px;margin:40px auto 0}
.sv-pc{border:1px solid #e5e7eb;border-radius:16px;padding:28px;text-align:left}
.sv-pc.hl{border:2px solid ${ACCENT}}
.sv-pc .k{font-size:15px;font-weight:700;color:#6b7280;margin-bottom:8px}
.sv-pc .v{font-size:34px;font-weight:900}
.sv-end{background:#1f1714;color:#fff;margin-top:120px;padding:96px 24px;text-align:center}
.sv-end .sv-h2{color:#fff}
.sv-end .sv-btn.line{background:transparent;color:#fff;border-color:rgba(255,255,255,.7)}
.sv-end .sv-btn.solid{background:${ACCENT};color:#fff;border-color:${ACCENT}}
button.sv-btn{cursor:pointer;font-family:inherit}
.sv-vmodal{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;padding:24px}
.sv-vmodal .box{position:relative;width:100%;max-width:1100px;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden}
.sv-vmodal iframe{width:100%;height:100%;border:0;display:block}
.sv-vmodal .x{position:absolute;top:6px;right:10px;z-index:1;border:0;background:none;color:#fff;font-size:34px;line-height:1;cursor:pointer}
.sv-src{display:grid;grid-template-columns:260px 1fr;gap:32px;max-width:1060px;margin:56px auto 0;text-align:left;align-items:start}
.sv-src-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.sv-src-list button{width:100%;display:flex;align-items:center;gap:12px;padding:14px 18px;border:0;border-radius:12px;background:none;font:inherit;font-size:18px;font-weight:700;color:#6b7280;cursor:pointer;text-align:left}
.sv-src-list button:hover{background:#f9fafb}
.sv-src-list button.on{background:${ACCENT_SOFT};color:${ACCENT}}
.sv-src-view img{display:block;width:100%;height:auto;border-radius:14px;border:1px solid #e5e7eb;box-shadow:0 24px 60px rgba(31,23,20,.16)}
@container (max-width:860px){.sv-src{grid-template-columns:1fr}}
.sv-rv-wrap{--rv-w:640px;--rv-gap:24px;position:relative;margin:48px auto 0;overflow:hidden;max-width:1400px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
.sv-rv-track{display:flex;gap:var(--rv-gap);width:100%}
.sv-rv{flex:0 0 var(--rv-w);background:#fafafa;border:1px solid #e5e7eb;border-radius:28px;padding:40px 40px 34px;text-align:left;box-sizing:border-box;opacity:.4;cursor:pointer;transition:opacity .7s}
.sv-rv.on{opacity:1;cursor:default}
.sv-rv .q{font-size:72px;line-height:.6;font-weight:900;color:#d1d5db;height:36px;font-family:Georgia,serif}
.sv-rv .txt{font-size:21px;line-height:1.8;color:#111827;margin-top:18px;white-space:pre-line}
.sv-rv.empty .txt{color:#9ca3af}
.sv-rv .who{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600;color:#6b7280;margin-top:24px}
.sv-rv-dots{display:flex;gap:8px;justify-content:center;margin-top:24px}
.sv-rv-dots button{width:8px;height:8px;border-radius:4px;border:0;background:#d1d5db;cursor:pointer;padding:0}
.sv-rv-dots button.on{width:22px;background:#1f1714}
@container (max-width:860px){.sv-rv-wrap{--rv-w:calc(100cqw - 64px);--rv-gap:14px}.sv-rv{padding:28px}}
.sv-uses{display:grid;grid-template-columns:repeat(2,1fr);gap:56px 72px;max-width:900px;margin:56px auto 0}
.sv-use img{display:block;width:100%;aspect-ratio:5/3;object-fit:cover;object-position:top;border-radius:18px;border:1px solid #e5e7eb}
.sv-use .t{font-size:22px;font-weight:800;margin-top:22px}
.sv-use .d{font-size:16px;line-height:1.7;color:#4b5563;margin-top:10px;white-space:pre-line}
@container (max-width:860px){.sv-uses{grid-template-columns:1fr;gap:40px}}
/* STEP 개요 칸 — 왼쪽 제목·목록 카드, 오른쪽 큰 번호·그림 (2026-12-07 사장님 시안) */
.sv-ov{position:relative;max-width:1000px;margin:0 auto;padding:120px 24px 0;display:grid;grid-template-columns:380px 1fr;gap:48px 32px;align-items:center;text-align:left}
.sv-ov>.head{grid-column:1/-1;position:relative;z-index:1}
.sv-ov .tag{display:inline-block;background:#e0531f;color:#fff;font-size:12px;font-weight:900;letter-spacing:-.2px;padding:5px 10px;border-radius:4px;margin-bottom:20px}
.sv-ov .hd{font-size:clamp(28px,4cqw,44px);line-height:1.35;font-weight:900;color:#1f1714;letter-spacing:-.03em;margin:0}
.sv-ov .hd em{font-style:normal;color:#e0531f}
.sv-ov .num{position:absolute;right:24px;top:96px;font-size:clamp(120px,19cqw,210px);line-height:1;font-weight:900;color:#f1ebe6;letter-spacing:-.05em;pointer-events:none;user-select:none}
/* 도입 전·후 카드 4장 (2026-12-07 사장님: 부기사 고객사례 모양) */
.sv-ba{max-width:1120px;margin:0 auto;padding:110px 24px 0} /* 페이지 맨 아래, 신청 띠 바로 위 */
.sv-ba .k{text-align:center;font-size:16px;font-weight:800;color:${ACCENT};margin-bottom:14px}
.sv-ba h2{text-align:center;font-size:clamp(24px,3cqw,34px);font-weight:900;letter-spacing:-.04em;color:#1f1714;margin:0 0 16px;line-height:1.3}
.sv-ba .sub{text-align:center;font-size:17px;color:#5b524d;margin:0 0 48px}
.sv-ba .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.sv-ba .ba{background:#fff;border:1px solid #eee5dc;border-radius:18px;padding:22px 18px;box-shadow:0 10px 26px rgba(31,23,20,.05);text-align:left}
.sv-ba .hd{display:flex;align-items:center;gap:12px;padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid #f1ebe6}
.sv-ba .hd .ic{flex:none;width:44px;height:44px;border-radius:50%;background:#f7f2ed;display:flex;align-items:center;justify-content:center}
.sv-ba .hd small{display:block;font-size:12.5px;color:#9a918b;margin-top:2px}
.sv-ba .hd .ic.ai{font-size:13px;font-weight:900;color:#fff;background:${ACCENT}}
.sv-ba .ba{display:flex;flex-direction:column}
.sv-ba .q{flex:1;font-size:16.5px;font-weight:800;color:#1f1714;line-height:1.5;margin:0 0 18px;min-height:50px;letter-spacing:-.02em}
.sv-ba .hd img{width:24px;height:24px;object-fit:contain}
.sv-ba .hd b{display:block;font-size:14.5px;font-weight:800;color:#1f1714}
.sv-ba .b,.sv-ba .a{border-radius:12px;padding:12px 14px}
.sv-ba .b{border:1.5px dashed #e5ddd5;background:#fcfaf8}
.sv-ba .a{background:#fdeee0;border:1.5px solid #f6c9a3}
.sv-ba i{display:inline-block;font-style:normal;font-size:11px;font-weight:900;letter-spacing:.08em;border-radius:5px;padding:2px 7px;margin-bottom:6px}
.sv-ba .b i{color:#8a817b;background:#efe9e3}
.sv-ba .a i{color:#fff;background:${ACCENT}}
.sv-ba .b span{display:block;font-size:14px;color:#7a716c}
.sv-ba .a span{display:block;font-size:14.5px;font-weight:800;color:#1f1714}
.sv-ba .ar{width:26px;height:26px;margin:-8px auto;position:relative;z-index:1;border-radius:50%;background:${ACCENT};color:#fff;font-size:14px;font-weight:900;display:flex;align-items:center;justify-content:center}
@container (max-width:860px){.sv-ba{padding:72px 20px 0}.sv-ba .sub{font-size:15px;margin-bottom:28px}.sv-ba .grid{grid-template-columns:1fr 1fr;gap:10px}.sv-ba .ba{padding:16px 12px}.sv-ba .hd b{font-size:13px}.sv-ba .q{font-size:14.5px}}
.sv-ov-band{background:#f9f6f2;margin-top:0;padding-bottom:120px} /* 위 칸과 사이 빈 공간 없앰 (2026-12-07 사장님: 공간 줄여줘) */
.sv-ov-band .sv-ov .num{display:none}
.sv-ov-band.green{background:#edf7f1} /* 공실스터디 맨 아래 개요 — 연한 녹색 (2026-12-08 사장님) */
.sv-ov-band.green .sv-ov .tag,.sv-ov-band.green .sv-ov .row .bd{background:#0f7a4c}.sv-ov-band.green .sv-ov .hd em,.sv-ov-band.green .sv-ov .row .ic{color:#0f7a4c}.sv-ov-band.green .sv-ov .box{border-color:#9fd3b6} /* 강조색도 진한 녹색 (2026-12-08 사장님) */
.sv-ov .box{position:relative;z-index:1;background:#fff;border:1.5px solid #f0a988;border-radius:16px;padding:6px 24px}
.sv-ov .row{display:flex;align-items:center;gap:16px;padding:22px 0;border-top:1px solid #ebe7e3;font-size:16px;line-height:1.55;color:#374151}
.sv-ov .row:first-child{border-top:0}
.sv-ov .row b{color:#111827;font-weight:800}
.sv-ov .row .ic{flex:0 0 34px;display:flex;justify-content:center;color:#e0531f}
.sv-ov .row .bd{background:#e0531f;color:#fff;font-size:12px;font-weight:900;padding:3px 7px;border-radius:4px}
.sv-ov .pic{position:relative;z-index:1}
.sv-ov>.more{grid-column:1/-1;order:3;text-align:center;position:relative;z-index:1} /* 첫 화면 → 세부 페이지 (2026-12-07) */
.sv-ov .pic img{display:block;width:100%;height:auto;border-radius:14px;box-shadow:0 20px 44px rgba(31,23,20,.12)}
@container (max-width:860px){.sv-ov{grid-template-columns:1fr;padding-top:88px}.sv-ov .num{display:none}.sv-ov .box{padding:4px 20px}}
/* STEP 2 개요 — 1번을 거울처럼: 제목 오른쪽 · 02 왼쪽, 사진 왼쪽 · 목록 오른쪽 (2026-12-07 사장님: "상세 내용을 우측에 1번과 같이 리스트로") */
.sv-ov.wide{grid-template-columns:1fr 380px}
.sv-ov.wide>.head{text-align:right}
.sv-ov.wide .num{right:auto;left:24px}
.sv-ov.wide .sv-dev{order:1}
.sv-ov.wide .box{order:2}
@container (max-width:860px){.sv-ov.wide{grid-template-columns:1fr}.sv-ov.wide>.head{text-align:left}}
/* SNS 자동화 01~03 — 작은 주황 번호 글씨 · 좌우 칸 (2026-12-07 사장님) */
.sv-lbl{font-size:15px;font-weight:800;letter-spacing:.04em;color:${ACCENT};margin-bottom:14px}
.sv-zz-band{background:#f9f6f2;margin-top:120px}
/* 문제 칸 — 가운데 제목 · 고민 카드 4장 (2026-12-08 사장님: 부기사 모양) */
.sv-worry{--wc:${ACCENT};--ws:rgba(234,115,29,.28);--wbg:#fdf4e7;max-width:1120px;margin:0 auto;padding:100px 24px 90px;display:grid;grid-template-columns:1fr 1fr;column-gap:120px;row-gap:56px;background:radial-gradient(ellipse at center,var(--wbg) 0,rgba(255,255,255,0) 62%)}
.sv-worry.blue{--wc:#1d84e8;--ws:rgba(29,132,232,.28);--wbg:#e6f2fd}
.sv-worry.green{--wc:#0f7a4c;--ws:rgba(15,122,76,.26);--wbg:#e7f6ee} /* 부동산특강 (2026-12-08) */
.sv-worry .who-h{grid-column:1/-1;text-align:center;font-size:clamp(24px,3cqw,34px);font-weight:900;letter-spacing:-.04em;line-height:1.4;color:#1f1714;margin:24px 0 -30px}
.sv-worry .who-h span{color:var(--wc)}
.sv-worry .who-h+.who{margin-top:0}
/* 강의 세 갈래 — 큰 카드 묶음 (2026-12-08 사장님: 부기사 "제품 및 서비스" 모양 참고) */
.sv-lec{max-width:1120px;margin:0 auto;padding:40px 24px 110px;text-align:left}
.sv-lec .k{font-size:14px;font-weight:800;color:#0f7a4c;margin-bottom:12px}
.sv-lec .k::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#0f7a4c;margin-right:8px;vertical-align:middle}
.sv-lec h2{font-size:clamp(26px,3.2cqw,38px);font-weight:900;letter-spacing:-.04em;color:#1f1714;margin:0 0 12px}
.sv-lec .lead{font-size:17px;color:#4b5563;margin:0 0 36px}
.sv-lec .grid{display:grid;grid-template-columns:1.25fr 1fr 1fr;grid-template-rows:auto auto;gap:16px}
.sv-lec .c{position:relative;border-radius:22px;padding:30px 30px 28px;display:flex;flex-direction:column;overflow:hidden;text-decoration:none;color:inherit;transition:transform .2s,box-shadow .2s}
.sv-lec .c:hover{transform:translateY(-3px);box-shadow:0 18px 40px rgba(31,23,20,.08)}
.sv-lec .c.a{grid-column:1/3;background:linear-gradient(135deg,#dff4e8,#eef9f3)}
.sv-lec .c.b{grid-column:3;grid-row:1/3;background:linear-gradient(160deg,#e6ebff,#dcd8fb)}
.sv-lec .c.c3{grid-column:1/3;background:linear-gradient(135deg,#fde8ec,#fdf1f3)}
.sv-lec .c h3{font-size:22px;font-weight:900;letter-spacing:-.03em;color:#1f1714;margin:0 0 8px}
.sv-lec .c p{font-size:14.5px;color:#5b6470;line-height:1.6;margin:0 0 18px}
.sv-lec .tags{display:flex;flex-wrap:wrap;gap:6px;max-width:330px}
.sv-lec .tags span{font-size:12.5px;font-weight:700;color:#374151;background:rgba(255,255,255,.85);border-radius:8px;padding:5px 10px}
.sv-lec .go{margin-top:auto;padding-top:22px}
.sv-lec .go i{display:inline-flex;width:30px;height:30px;border-radius:50%;border:1.5px solid #1f1714;align-items:center;justify-content:center;font-style:normal;font-size:15px}
.sv-lec .art{position:absolute;right:28px;top:50%;transform:translateY(-50%);display:grid;grid-template-columns:repeat(3,64px);gap:14px;pointer-events:none}
.sv-lec .c.b .art{position:static;transform:none;margin:26px auto 6px;grid-template-columns:repeat(3,58px);gap:12px}
.sv-lec .art span{width:64px;height:64px;border-radius:18px;background:#fff;box-shadow:0 10px 22px rgba(31,23,20,.10);display:flex;align-items:center;justify-content:center}
.sv-lec .c.b .art span{width:58px;height:58px}
.sv-lec .art span:nth-child(3n+2){transform:translateY(14px)}
.sv-lec .art span.on{background:var(--lc);box-shadow:0 12px 24px var(--ls)}
.sv-lec .art svg{width:28px;height:28px}
.sv-lec .c.a{--lc:#0f7a4c;--ls:rgba(15,122,76,.3)}.sv-lec .c.b{--lc:#4f46e5;--ls:rgba(79,70,229,.3)}.sv-lec .c.c3{--lc:#e11d48;--ls:rgba(225,29,72,.28)}
@container (max-width:860px){.sv-lec{padding:24px 20px 72px}.sv-lec .grid{grid-template-columns:1fr}.sv-lec .c.a,.sv-lec .c.b,.sv-lec .c.c3{grid-column:auto;grid-row:auto}.sv-lec .art{position:static;transform:none;margin:22px 0 4px;grid-template-columns:repeat(3,52px);gap:10px}.sv-lec .art span,.sv-lec .c.b .art span{width:52px;height:52px;border-radius:15px}}
/* 강사 카드 — 특강 상세(study_read) 강사진 소개 참고 (2026-12-08 사장님) */
.sv-worry .who{grid-column:1/-1;justify-self:center;width:100%;max-width:880px;box-sizing:border-box;margin-top:24px;display:grid;grid-template-columns:300px 1fr;gap:36px;align-items:center;background:#fff;border:1px solid #e3efe8;border-radius:22px;padding:28px;box-shadow:0 16px 40px rgba(15,122,76,.10);text-align:left}
.sv-worry .who img{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:14px;display:block}
.sv-worry .who .tg{display:inline-block;font-size:12.5px;font-weight:900;color:#fff;background:var(--wc);border-radius:999px;padding:3px 11px;margin-bottom:10px}
.sv-worry .who h3{font-size:24px;font-weight:900;letter-spacing:-.03em;color:#1f1714;margin:0 0 4px}
.sv-worry .who .role{font-size:14.5px;font-weight:800;color:var(--wc);margin:0 0 16px}
.sv-worry .who ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(4,auto);grid-auto-flow:column;gap:7px 24px}
.sv-worry .who li{font-size:14.5px;color:#4b5563;line-height:1.5}
.sv-worry .who li b{color:#1f1714;font-weight:800;margin-right:4px}
@container (max-width:860px){.sv-worry .who{grid-template-columns:1fr;gap:20px;padding:20px;margin-top:12px}.sv-worry .who ul{grid-template-columns:1fr;grid-template-rows:none;grid-auto-flow:row}.sv-worry .who-h{margin:28px 0 0;font-size:22px}}
.sv-worry+.sv-zz-band{margin-top:0}
.sv-worry .mid{grid-column:1/-1;text-align:center}
.sv-worry .mid .k{font-size:15px;font-weight:800;color:#1f1714;margin-bottom:14px}
.sv-worry .mid .k::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--wc);margin-right:8px;vertical-align:middle}
.sv-worry .mid h2{font-size:clamp(26px,3.4cqw,40px);font-weight:900;letter-spacing:-.04em;color:#1f1714;line-height:1.35;margin:0 0 14px}
.sv-worry .mid h2 span{color:var(--wc)}
.sv-worry .mid .src{font-size:12.5px;color:#9ca3af;margin:0}
.sv-worry .w{position:relative;width:100%;max-width:470px}
.sv-worry .w.l{justify-self:start;padding-left:118px}
.sv-worry .w.r{justify-self:end;padding-right:118px}
.sv-worry .w2,.sv-worry .w4{margin-top:30px}
.sv-worry .av{position:absolute;top:30px;width:96px;height:96px;border-radius:50%;background:#fff;box-shadow:0 12px 30px rgba(31,23,20,.12);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;color:var(--wc)}
.sv-worry .w.l .av{left:0}.sv-worry .w.r .av{right:0}
.sv-worry .av img{width:46px;height:46px;object-fit:contain}
.sv-worry .cd{position:relative;z-index:1;background:#fff;border:1px solid #eee5dc;border-radius:18px;padding:20px 22px;box-shadow:0 14px 34px rgba(31,23,20,.07)}
.sv-worry .cd small{display:block;font-size:12.5px;font-weight:800;color:#a39c99;margin-bottom:8px}
.sv-worry .cd b{display:block;font-size:18px;font-weight:900;color:#1f1714;line-height:1.4;letter-spacing:-.03em;margin-bottom:8px}
.sv-worry .cd span{display:block;font-size:13.5px;color:#7a716c}
.sv-worry .sol{margin-top:8px;background:var(--wc);color:#fff;border-radius:14px;padding:14px 18px;font-size:15.5px;font-weight:800;display:flex;align-items:center;gap:10px;box-shadow:0 12px 26px var(--ws)}
.sv-worry .sol em{font-style:normal;font-size:11.5px;font-weight:800;background:rgba(255,255,255,.22);border-radius:6px;padding:3px 8px;flex:none}
@container (max-width:860px){.sv-worry{grid-template-columns:1fr;row-gap:18px;padding:64px 20px}.sv-worry .mid{order:-1;margin-bottom:18px}.sv-worry .w{max-width:none;justify-self:stretch!important;padding:0!important;margin-top:0!important}.sv-worry .av{display:none}.sv-worry .cd b{font-size:16px}}
/* 한 번 등록 → 여러 곳 (2026-12-07 사장님: 부기사 모양 참고) */
.sv-send-band{background:#f9f6f2}
.sv-send-band+.sv-zz-band{margin-top:0}
.sv-send{max-width:1120px;margin:0 auto;padding:100px 24px}
.sv-send .k{text-align:center;font-size:16px;font-weight:800;color:${ACCENT};margin-bottom:14px}
.sv-send h2{text-align:center;font-size:clamp(24px,3cqw,34px);font-weight:900;letter-spacing:-.04em;color:#1f1714;margin:0 0 16px;line-height:1.3}
.sv-send .sub{text-align:center;font-size:17px;color:#5b524d;margin:0 0 52px;line-height:1.6}
.sv-send .row{display:grid;grid-template-columns:340px 120px 1fr;align-items:center}
.sv-send .card{background:#fff;border:2px solid ${ACCENT};border-radius:20px;padding:18px;box-shadow:0 20px 44px rgba(194,65,12,.12)}
.sv-send .card .tag{display:inline-block;font-size:12.5px;font-weight:800;color:#c2410c;background:#fdeee0;border-radius:6px;padding:4px 9px;margin-bottom:12px}
.sv-send .card .ph{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:12px;margin-bottom:14px}
.sv-send .card b{display:block;font-size:16px;font-weight:800;color:#1f1714;margin-bottom:10px}
.sv-send .card .fields{display:flex;flex-wrap:wrap;gap:6px}
.sv-send .card .fields span{font-size:12.5px;color:#5b524d;background:#f4efea;border-radius:999px;padding:4px 10px}
.sv-send .go{justify-self:center;width:72px;height:72px;border-radius:50%;background:${ACCENT};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 12px rgba(234,115,29,.14),0 14px 30px rgba(194,65,12,.3)}
.sv-send .chs{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.sv-send .c{background:#fff;border:1px solid #eee5dc;border-radius:16px;padding:20px 18px;box-shadow:0 8px 22px rgba(31,23,20,.05)}
.sv-send .c img{display:block;height:34px;width:auto;max-width:110px;object-fit:contain;margin-bottom:16px}
.sv-send .c b{display:block;font-size:17px;font-weight:800;color:#1f1714;margin-bottom:6px}
.sv-send .c span{display:block;font-size:13.5px;color:#7a716c}
@container (max-width:860px){.sv-send{padding:64px 20px}.sv-send .sub{font-size:15px;margin-bottom:32px}.sv-send .row{grid-template-columns:1fr;gap:20px}.sv-send .go{transform:rotate(90deg);width:56px;height:56px}.sv-send .chs{grid-template-columns:1fr 1fr;gap:10px}.sv-send .c{padding:16px 14px}.sv-send .c b{font-size:15px}}
/* 흐름 6단계 — 번호 동그라미가 연한 주황에서 진한 주황으로 · 사이 줄 (2026-12-07 사장님) */
.sv-flow{max-width:1120px;margin:0 auto;padding:40px 24px 60px;text-align:left} /* 아래 좌우 칸과 같은 폭 (2026-12-07 사장님: 라인 맞춰 크게) */
.sv-flow .k,.sv-flow h2,.sv-flow .sub{text-align:center} /* 위 글 세 줄 가운데 (2026-12-07 사장님) */
.sv-flow .k{font-size:16px;font-weight:800;color:${ACCENT};margin-bottom:14px}
.sv-flow .k::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:${ACCENT};margin-right:8px;vertical-align:middle}
.sv-flow h2{font-size:clamp(24px,3cqw,34px);font-weight:900;letter-spacing:-.04em;color:#1f1714;margin:0 0 16px;line-height:1.3}
.sv-flow .sub{font-size:19px;color:#5b524d;margin:0 0 52px;line-height:1.6}
.sv-flow ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr) auto} /* 06이 오른쪽 끝 줄에 닿게 */
.sv-flow li{position:relative}
.sv-flow li i{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:50%;font-style:normal;font-size:16px;font-weight:800;margin-bottom:24px}
.sv-flow li:not(:last-child)::after{content:"";position:absolute;top:26px;left:64px;right:12px;height:2px;background:#f6c9a3}
.sv-flow li:nth-child(1) i{background:#fdeee0;color:#c2410c}
.sv-flow li:nth-child(2) i{background:#fbd9bb;color:#c2410c}
.sv-flow li:nth-child(3) i{background:#f8b77f;color:#fff}
.sv-flow li:nth-child(4) i{background:#f39648;color:#fff}
.sv-flow li:nth-child(5) i{background:#e8731d;color:#fff}
.sv-flow li:nth-child(6) i{background:#b8520c;color:#fff}
.sv-flow li:nth-child(n+3):not(:last-child)::after{background:#f0a465}
.sv-flow li b{display:block;font-size:21px;font-weight:800;color:#1f1714;margin-bottom:8px;letter-spacing:-.02em}
.sv-flow li span{display:block;font-size:15.5px;color:#7a716c}
@container (max-width:860px){.sv-flow{padding:24px 20px 40px}.sv-flow .sub{margin-bottom:32px}.sv-flow ol{grid-template-columns:repeat(3,1fr);row-gap:28px}.sv-flow li:nth-child(3)::after{display:none}.sv-flow li b{font-size:16px}.sv-flow li span{font-size:13px}.sv-flow li i{width:42px;height:42px;font-size:14px}.sv-flow li:not(:last-child)::after{top:21px;left:52px}}
/* 문제 칸 — 번호 대신 질문 꼬리표 · 숫자 카드 3장 · 빨간 문제 줄 · 다음 칸으로 잇는 줄 (2026-12-07 사장님 회의) */
.sv-lbl.prob{color:#1f1714}
.sv-prob{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:28px 0 22px}
.sv-prob>div{background:#fff;border:1px solid #eee5dc;border-radius:14px;padding:18px 14px;text-align:center;box-shadow:0 6px 18px rgba(31,23,20,.05)}
.sv-prob b{display:block;font-size:26px;font-weight:900;letter-spacing:-.03em;color:#1f1714;line-height:1.2;margin-bottom:8px}
.sv-prob b.t{font-size:19px;line-height:1.55;margin-bottom:6px}
.sv-prob span{display:block;font-size:13.5px;color:#6b625d;line-height:1.5}
.sv-prob-line{font-size:18px;font-weight:800;color:#dc2626;margin:0 0 14px;letter-spacing:-.02em}
.sv-prob-next{font-size:16px;font-weight:800;color:${ACCENT};margin:0 0 18px}
.sv-prob-next span{display:inline-block;margin-right:6px}
@container (max-width:860px){.sv-prob{grid-template-columns:1fr 1fr 1fr;gap:6px}.sv-prob b{font-size:19px}.sv-prob b.t{font-size:14px}.sv-prob span{font-size:12px}.sv-prob-line{font-size:16px}}
.sv-zz-band.white{background:#fff;margin-top:0}
.sv-zz-band.sky{background:#eef6fe}
.sv-zz-band.gray{background:#f4f5f7} /* 공실스터디 세부 페이지 칸 — 연한 회색 (2026-12-08 사장님) */
/* 공실홈페이지 페이지 — 바탕 · 글자 · 단추 모두 하늘색 계통 (2026-12-08 사장님: "홈페이지는 하늘색 계통") */
.sv-hp .sv-zz-band:not(.white),.sv-hp .sv-ov-band{background:#eef6fe}
.sv-hp .sv-lbl,.sv-hp .sv-p b{color:#1d84e8}
.sv-hp .sv-btn.solid{background:#1d84e8;border-color:#1d84e8}
.sv-hp .sv-btn.line{color:#1d84e8;border-color:#1d84e8}
.sv-hp .sv-btn.line:hover{background:#eef6fe}
.sv-hp .sv-ov .tag,.sv-hp .sv-ov .row .bd{background:#1d84e8}
.sv-hp .sv-ov .hd em,.sv-hp .sv-ov .row .ic{color:#1d84e8}
.sv-hp .sv-ov .box{border-color:#a9d0f5}
.sv-hp .sv-dev .sync{border-color:#cfe3f8}
.sv-hp .sv-dev .sync .arr{background:#1d84e8}
/* 공실홈페이지 "이런 고민, 있으셨죠?" 파란색 (2026-12-08 사장님) */
.sv-hp .sv-ba .k{color:#1d84e8}
.sv-hp .sv-ba .hd .ic{background:#eaf3fd}
.sv-hp .sv-ba .hd .ic svg{width:22px;height:22px}
.sv-hp .sv-ba .a{background:#e6f1fd;border-color:#a9d0f5}
.sv-hp .sv-ba .a i,.sv-hp .sv-ba .ar{background:#1d84e8}
.sv-hp .sv-dev .sync .sub{color:#1d84e8} /* 공실홈페이지 페이지 — 하늘색 바탕 (2026-12-08 사장님) */
.sv-zz-band.white+.sv-zz-band,.sv-zz-band.white+.sv-band,.sv-zz-band.white+.sv-band-y{margin-top:0}
.sv-zz .sv-src-list{margin-top:8px}
.sv-dev{position:relative;z-index:1;padding:0 9% 6% 0}
.sv-dev .pc{display:block;width:100%;height:auto;filter:drop-shadow(0 18px 30px rgba(31,23,20,.18))}
.sv-dev .sync{position:absolute;left:3%;top:-14%;background:#fff;border:1px solid #f0d9c8;border-radius:14px;padding:12px 16px;box-shadow:0 14px 30px rgba(31,23,20,.14)}
.sv-dev .sync .top{display:flex;align-items:center;gap:10px}
.sv-dev .sync img{height:30px;width:auto;display:block}
.sv-dev .sync .arr{width:30px;height:30px;border-radius:50%;background:#e0531f;color:#fff;display:flex;align-items:center;justify-content:center}
.sv-dev .sync b{font-size:16px;font-weight:900;color:#111827}
.sv-dev .sync .sub{margin-top:6px;font-size:12.5px;font-weight:700;color:#e0531f;text-align:center}
@container (max-width:860px){.sv-dev .sync{left:0;top:-8%;padding:8px 12px}.sv-dev .sync img{height:22px}}
.sv-dev .mo{position:absolute;right:0;bottom:0;width:24%;height:auto;border-radius:18px;filter:drop-shadow(0 14px 24px rgba(31,23,20,.28))}
.sv-zz-img.tall{max-width:380px;justify-self:center}
.sv-ai{background:#fff;border:1px solid #ece7e2;border-radius:18px;padding:28px;box-shadow:0 20px 44px rgba(31,23,20,.10);max-width:460px;width:100%;justify-self:center}
.sv-ai .hd{font-size:15px;font-weight:800;color:#6b7280;margin-bottom:14px}
.sv-ai .row{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid #f1ece7;border-radius:12px;margin-bottom:10px}
.sv-ai .dot{width:34px;height:34px;border-radius:10px;color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;font-size:16px}
.sv-ai .nm{flex:1;font-size:17px;font-weight:800;color:#111827}
.sv-ai .tg{font-size:13px;font-weight:700;color:#15803d;background:#ecfdf5;padding:4px 10px;border-radius:999px}
.sv-ai .ft{display:flex;gap:10px;margin-top:16px}
.sv-ai .ft span{flex:1;text-align:center;background:${ACCENT_SOFT};border-radius:10px;padding:12px 8px;font-size:14.5px;color:#374151}
.sv-ai .ft b{color:#e0531f;font-weight:900}
.sv-zz.rev>.sv-ai,.sv-zz.rev>.sv-src-view{order:-1}
.sv-zz.rev>.sv-zz-img{order:-1}
.sv-zz .sv-btns{justify-content:flex-start;margin-top:8px}
.sv-zz{max-width:1120px;margin:0 auto;padding:110px 24px;display:grid;grid-template-columns:1.05fr 1fr;gap:56px;align-items:center;text-align:left}
.sv-zz .sv-h2{margin-bottom:22px;font-size:clamp(24px,3cqw,34px)}
.sv-zz .sv-p{margin:0 0 18px;max-width:none;font-size:17px}
.sv-zz .src{font-size:12.5px;color:#9ca3af;margin:0;line-height:1.6}
/* 문제 칸 — 2열 대신 글 위 · 영상 아래 가운데 (2026-12-07 사장님) */
.sv-zz.stack{grid-template-columns:1fr;gap:44px;text-align:center;max-width:900px}
.sv-zz.stack .sv-prob{max-width:720px;margin-left:auto;margin-right:auto}
.sv-zz.stack .sv-zz-img{max-width:820px;margin:0 auto}
.sv-zz-img{display:block;width:100%;height:auto;border-radius:14px;box-shadow:0 20px 44px rgba(31,23,20,.12)}
@container (max-width:860px){.sv-zz{grid-template-columns:1fr;gap:32px;padding:72px 24px}.sv-zz.rev>.sv-zz-img,.sv-zz.rev>.sv-ai,.sv-zz.rev>.sv-src-view{order:0}.sv-zz .sv-btns{justify-content:center}}
/* 희망찬 결과 칸 (2026-12-07 사장님 시안) */
.sv-res{max-width:860px;margin:44px auto 0;padding:0;text-align:left}
.sv-res .ln{width:1px;height:72px;background:#d6d3d1;margin:0 auto 28px}
.sv-res .box{background:#fff;box-shadow:0 10px 30px rgba(120,80,20,.06);border-radius:18px;padding:28px}
.sv-res .ph{aspect-ratio:16/7;border-radius:12px;background:repeating-linear-gradient(45deg,#f3f4f6,#f3f4f6 14px,#eef0f3 14px,#eef0f3 28px);border:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:15px;font-weight:600}
.sv-res .vid{display:block;width:100%;height:auto;border-radius:12px;box-shadow:0 16px 36px rgba(31,23,20,.12)}
.sv-res .chips{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:22px}
.sv-res .chip{background:#fff;border:1px solid #efe9e3;border-radius:10px;padding:16px 14px;display:flex;flex-direction:column;gap:12px;font-size:14.5px;font-weight:700;color:#1f2937}
.sv-res .chip svg{color:#e0531f}
.sv-res .chip img.logo{width:30px;height:30px;object-fit:contain} /* 실제 SNS 아이콘 (2026-12-07 사장님) */
.sv-res .msg{margin:26px 0 4px;text-align:center;font-size:17px;font-weight:600;color:#374151;word-break:keep-all}
.sv-res .msg .ar{color:#e0531f;margin:0 6px}
.sv-res .msg b{color:#e0531f;font-weight:800}
@container (max-width:860px){.sv-res .box{padding:16px}.sv-res .chips{grid-template-columns:repeat(3,1fr)}.sv-res .chip{padding:12px 10px;font-size:13px}}
/* 마지막 신청 띠 (2026-12-07) */
.sv-cta{background:#1b1715;margin-top:120px} /* 참고 톤: 거의 검정 밤색 + 산호 주황 글자 + 회색 설명 (2026-12-07 사장님) */
.sv-cta .k{font-size:14px;font-weight:800;letter-spacing:.12em;color:#f37344;margin:0 0 16px}
.sv-cta .sv-h2 em{font-style:normal;color:#f37344}
.sv-cta .sv-sec{padding:96px 24px 100px}
.sv-cta .sv-h2{color:#fff;font-size:clamp(28px,3.6cqw,44px);margin-bottom:22px}
.sv-cta .sub{font-size:17px;font-weight:500;color:#a39c99;margin:0 0 40px}
.sv-cta .btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
.sv-cta .b{display:inline-flex;align-items:center;justify-content:center;height:56px;padding:0 26px;border-radius:10px;font-size:16px;font-weight:800;text-decoration:none}
.sv-cta .b.w{background:#f37344;color:#fff}
.sv-cta .b.w:hover{filter:brightness(1.08)}
.sv-cta .b.o{border:1.5px solid #4a423e;color:#fff}
.sv-cta .b.o:hover{background:rgba(255,255,255,.06)}
@container (max-width:860px){.sv-cta .sv-sec{padding:72px 20px}.sv-cta .sub{font-size:15px}.sv-cta .b{height:52px;font-size:15px;padding:0 18px}}
/* 세부 페이지 띠 색 (2026-12-08 사장님): 공실홈페이지 = 파란 계열, 부동산특강 = 녹색 */
.sv-cta.bl{background:#0f2340}
.sv-cta.bl .k,.sv-cta.bl .sv-h2 em{color:#60a5fa}
.sv-cta.bl .sub{color:#a3b8d4}
.sv-cta.bl .b.w{background:#2563eb}
.sv-cta.bl .b.o{border-color:#2f4a70}
.sv-cta.g{background:#0f2e22}
.sv-cta.g .k,.sv-cta.g .sv-h2 em{color:#4ade80}
.sv-cta.g .sub{color:#a3c2b3}
.sv-cta.g .b.w{background:#16a34a}
.sv-cta.g .b.o{border-color:#2f5d4a}
.sv-dl{max-width:820px;margin:40px auto 0;text-align:left}
@container (max-width:860px){.sv-steps,.sv-grid,.sv-grid.five,.sv-cases,.sv-price{grid-template-columns:1fr}.sv-grid.five .sv-card,.sv-grid.five .sv-card:nth-child(4){grid-column:auto}.sv-sec{padding-top:88px}}
/* 폰 — 버튼 두 개를 옆으로 한 줄, 높이·글자 같게 ([금액안내] 좁게 · [신청] 넓게) (2026-11-26 사장님: 모바일에서 버튼이 이상함 → 옆으로 1줄) */
@container (max-width:860px){.sv-btns{flex-wrap:nowrap;gap:8px;width:100%;max-width:460px;margin-left:auto;margin-right:auto}.sv-btns .sv-btn.big{height:56px;min-width:0;padding:0 10px;border-radius:12px;font-size:15.5px;letter-spacing:-.3px;white-space:nowrap}.sv-btns .sv-btn.big.line{flex:0 0 34%}.sv-btns .sv-btn.big.solid{flex:1 1 auto}}
`;

/** 그림 — src 가 있으면 실제 앱에서 찍은 화면 (public/studio-shots, 2026-10-26), 없으면 자리 표시 */
function Shot({ label, ratio = "16 / 9", max = 1060, src }: { label: string; ratio?: string; max?: number; src?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt={label} loading="lazy" className="sv-img" style={{ maxWidth: max }} />;
  return <div className="sv-shot" style={{ aspectRatio: ratio, maxWidth: max }}>{label} 자리</div>;
}

/** [영상보기] 누르면 띄우는 유튜브 — 지금은 샘플 영상 (2026-10-26 사장님), 실제 시연 영상이 나오면 바꾼다 */
const SAMPLE_VIDEO = "ah-zWlk8mxM";

function VideoModal({ id, onClose }: { id: string; onClose: () => void }) {
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sv-vmodal" onClick={onClose}>
      <div className="box" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="x" onClick={onClose} aria-label="닫기">×</button>
        <iframe src={`https://www.youtube.com/embed/${id}?autoplay=1&rel=0`} title="공실뉴스 소개 영상" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
    </div>
  );
}

/** 실무 소스 칸 — 그림은 실제 앱 캡처, 없는 것은 자리만 (지어낸 화면 넣지 않음) */
/** 쇼츠 자동 발행기 왼쪽 단계 목록 (2026-11-10 사장님: 디자인 편집 칸과 같은 모양) */
const SHORTS_STEPS = [
  { t: "공실 고르기", d: "등록한 공실의 사진·정보로 대본이 채워집니다." },
  { t: "테마 고르기", d: "자막·글꼴·전환이 맞춰진 테마를 고르면 쇼츠가 완성됩니다." },
  { t: "한 번에 올리기", d: "도우미가 영상·제목·설명을 채우고, [게시]는 대표님이 직접 누릅니다." },
];

/** 공실스터디 자주 묻는 질문 (2026-12-08 사장님) — 답은 이 페이지와 특강 상세(study_read)에 적힌 사실만. 바뀌면 같이 고친다 */
const STUDY_FAQ: { q: string; a: string }[] = [
  { q: "컴퓨터나 AI를 잘 몰라도 따라갈 수 있나요?", a: "네. 어려운 이론보다 화면을 보며 순서대로 따라 하는 실습 위주입니다. 온라인 강의라 막히는 부분은 몇 번이고 다시 볼 수 있습니다." },
  { q: "어떤 내용을 배우나요?", a: "블로그 포스팅, 인스타그램 SNS, 유튜브 운영, 고객 상담 자동화를 배웁니다. 매매보고서 · 전단지 · 홍보지 · 명함 등 부동산 마케팅 실무에 필요한 작업도 함께 다룹니다." },
  { q: "오프라인 강의와 같은 내용인가요?", a: "네. 서울벤처대학원대학교와 강남구청에서 강남 · 서초 부동산 대표님들이 들으셨던 부동산 마케팅 강의를 온라인으로 옮겼습니다." },
  { q: "새 강의는 얼마나 자주 올라오나요?", a: "부동산 실무에 필요한 것만 골라 1주일에 1번 새 강의를 올립니다. 수강 기간은 수강 시작일로부터 12개월입니다." },
  { q: "스마트폰에서도 들을 수 있나요?", a: "네. PC는 물론 스마트폰에서도 강의실에 들어가 바로 볼 수 있습니다." },
];

/** 공실스터디 첫 칸 배경 사진 (2026-12-08) — 임시. 사장님이 AI 사진을 주시면 이 경로만 바꾼다 */
const STUDY_HERO_BG = "/images/study/gangnam-ai-lecture-2025.png";

const SOURCES: { t: string; i: string; src?: string }[] = [
  { t: "포토studio 편집 화면", i: "M3 4h18v12H3zM8 20h8M12 16v4M7 12l3-3 3 3 4-4", src: "/studio-shots/home-photo.webp" }, // 디자인 편집과 합침 (2026-11-05)
  { t: "이미지 소스", i: "M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6", src: "/studio-shots/src-media.webp" },
  { t: "인스타 · 페이스북 · 스레드 소스", i: "M4 4h16v16H4zM8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0M17 7h.01", src: "/studio-shots/f-photo-1.webp" },
  { t: "물건홍보 · 명함 · 썸네일", i: "M5 3h14v18H5zM8 7h8M8 11h8M8 15h5", src: "/studio-shots/f-flyer.webp" },
];

/** 회원 후기 — 실제 회원이 남긴 글만 넣는다 (지어낸 후기 금지). 비어 있으면 자리만 보인다 (2026-10-26 사장님) */
const REVIEWS: { text: string; who: string }[] = [
  { text: "블로그 포스팅, 아무리 교육을 받아도 안 됐는데\n이제 매일 2개씩 부담 없이 꾸준히 하고 있어요.", who: "양재 OO부동산" },
  { text: "포토샵으로 만들어 둔 홍보물이 많았는데,\n공실뉴스 포토studio가 PSD와 호환돼서\n기존 자료를 그대로 불러와 다 쓰고 있어요.", who: "서초 OO공인" },
  { text: "대형 부동산은 비싼 프로그램으로 매매보고서를 만든다던데,\n공실뉴스에서는 다양한 매물보고서를\n온라인 · 오프라인으로 바로 만들어 손님께 보내요.", who: "논현 사무실 전문 부동산" },
];

/** STEP 1 SNS 칸 · STEP 3 부동산마케팅 칸에 나눠 보여 준다 (2026-12-07) */
const MARKETING_REVIEWS = REVIEWS.slice(1);

/** 실제 후기가 들어오기 전 자리 — 3개가 돌아가는 모양만 보여 준다 */
const REVIEW_SLOTS = [1, 2, 3].map(() => ({ text: "공실뉴스부동산을 쓰는 대표님의 실제 후기가 이 자리에 들어갑니다.", who: "" }));

/** 후기 쓴 분 얼굴 자리 — 선으로 그린 작은 사람 (브루 후기처럼) */
const AVATAR = (
  <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
    <circle cx="20" cy="20" r="19" fill="#fff" stroke="#e5e7eb" />
    <path d="M11 14c0-6 4-9 9-9s9 3 9 9" fill="#fbbf24" stroke="#374151" strokeWidth="1.3" />
    <circle cx="20" cy="17" r="6.5" fill="#fff" stroke="#374151" strokeWidth="1.3" />
    <circle cx="17.8" cy="16.8" r=".9" fill="#374151" /><circle cx="22.2" cy="16.8" r=".9" fill="#374151" />
    <path d="M18.3 19.8q1.7 1.2 3.4 0" fill="none" stroke="#374151" strokeWidth="1.1" strokeLinecap="round" />
    <path d="M9 37c1-6 5-10 11-10s10 4 11 10" fill="none" stroke="#374151" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

function Reviews({ items = REVIEWS }: { items?: { text: string; who: string }[] }) {
  // 3개가 안 되면 남은 칸은 자리 표시로 채운다
  const list = [...items, ...REVIEW_SLOTS.slice(items.length)].map((r, k) => ({ ...r, empty: k >= items.length }));
  const n = list.length;
  // 옆으로 계속 흘러가는 띠 — 세 벌 이어 붙이고 가운데 벌에서 돈다 (끝에 닿으면 소리 없이 가운데로 되돌린다)
  const [pos, setPos] = React.useState(n);
  const [anim, setAnim] = React.useState(true);
  React.useEffect(() => {
    const t = setInterval(() => { setAnim(true); setPos((p) => p + 1); }, 4000);
    return () => clearInterval(t);
  }, []);
  const onEnd = () => {
    if (pos >= 2 * n || pos < n) { setAnim(false); setPos(n + (((pos - n) % n) + n) % n); }
  };
  const strip = [...list, ...list, ...list];
  const cur = (((pos - n) % n) + n) % n;
  return (
    <>
      <div className="sv-rv-wrap">
        <div className="sv-rv-track" onTransitionEnd={onEnd} style={{ transform: `translateX(calc(50% - (var(--rv-w) + var(--rv-gap)) * ${pos} - var(--rv-w) / 2))`, transition: anim ? "transform .7s cubic-bezier(.4,0,.2,1)" : "none" }}>
          {strip.map((r, k) => (
            <div key={k} className={`sv-rv${k === pos ? " on" : ""}${r.empty ? " empty" : ""}`} onClick={() => { setAnim(true); setPos(k); }}>
              <div className="q">“</div><div className="txt">{r.text}</div>{r.who && <div className="who">{AVATAR}<span>{r.who}</span></div>}
            </div>
          ))}
        </div>
      </div>
      <div className="sv-rv-dots">{list.map((_, k) => <button key={k} type="button" aria-label={`후기 ${k + 1}`} className={k === cur ? "on" : ""} onClick={() => { setAnim(true); setPos(n + k); }} />)}</div>
    </>
  );
}

const ico = (d: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

/** [이것도 다 됩니다] 그림 — 브루 "강력하고 놀라운 기능들"처럼 색 있는 작은 그림 (2026-10-26 사장님) */
const ART = {
  capture: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="6" y="12" width="52" height="34" rx="5" fill="#f3f4f6" stroke="#374151" strokeWidth="3" />
      <path d="M24 54h16M32 46v8" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="29" r="8" fill="#ef4444" />
      <path d="M12 18h6M12 18v6M52 18h-6M52 18v6M12 40h6M12 40v-6M52 40h-6M52 40v-6" stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
  remodel: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <path d="M8 30 32 10l24 20" stroke="#374151" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M14 26v28h36V26" fill="#fdf4e7" stroke="#374151" strokeWidth="3" strokeLinejoin="round" />
      <rect x="27" y="38" width="10" height="16" fill="#e8890c" />
      <path d="M50 4l2.2 5.8L58 12l-5.8 2.2L50 20l-2.2-5.8L42 12l5.8-2.2z" fill="#f59e0b" />
    </svg>
  ),
  flyer: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="12" y="6" width="36" height="50" rx="4" fill="#f3f4f6" stroke="#374151" strokeWidth="3" />
      <rect x="18" y="13" width="24" height="15" rx="2" fill="#93c5fd" />
      <path d="M18 35h24M18 42h24M18 49h14" stroke="#9ca3af" strokeWidth="3" strokeLinecap="round" />
      <rect x="42" y="30" width="14" height="10" rx="2" fill="#ef4444" />
    </svg>
  ),
  intake: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="6" y="8" width="52" height="48" rx="8" fill="#38bdf8" />
      <circle cx="32" cy="32" r="15" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M17 32h30M32 17c6 5 6 25 0 30M32 17c-6 5-6 25 0 30" stroke="#fff" strokeWidth="3" fill="none" />
    </svg>
  ),
  voice: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="22" y="6" width="20" height="32" rx="10" fill="#a78bfa" />
      <path d="M14 28a18 18 0 0 0 36 0M32 46v8" stroke="#374151" strokeWidth="3" strokeLinecap="round" fill="none" />
      <rect x="8" y="56" width="48" height="5" rx="2.5" fill="#fbbf24" />
    </svg>
  ),
  folder: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <path d="M6 16a4 4 0 0 1 4-4h14l6 6h24a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#fbbf24" />
      <path d="M6 26h52v24a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#f59e0b" />
      <rect x="22" y="34" width="20" height="12" rx="2" fill="#fff" />
    </svg>
  ),
  news: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="8" y="10" width="40" height="44" rx="5" fill="#fff" stroke="#374151" strokeWidth="3" />
      <rect x="14" y="17" width="28" height="9" rx="2" fill="#e8890c" />
      <path d="M14 33h28M14 40h28M14 47h18" stroke="#9ca3af" strokeWidth="3" strokeLinecap="round" />
      <path d="M48 22h6a2 2 0 0 1 2 2v26a4 4 0 0 1-8 0z" fill="#fde68a" stroke="#374151" strokeWidth="3" />
    </svg>
  ),
  design: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="6" y="10" width="44" height="36" rx="5" fill="#eef2ff" stroke="#374151" strokeWidth="3" />
      <path d="M12 40l10-12 8 8 6-6 8 10z" fill="#60a5fa" />
      <circle cx="20" cy="20" r="4" fill="#fbbf24" />
      <path d="M44 54l14-14-6-6-14 14-2 8z" fill="#e8890c" stroke="#374151" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  ),
  alert: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <path d="M32 8c-9 0-15 7-15 16v10l-5 8h40l-5-8V24c0-9-6-16-15-16z" fill="#fde68a" stroke="#374151" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 46a6 6 0 0 0 12 0" fill="none" stroke="#374151" strokeWidth="3" />
      <circle cx="46" cy="14" r="9" fill="#ef4444" />
      <path d="M42 15l3 3 5-6" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  // 쇼츠·릴스 편집기 — 세로 화면 안 재생 단추 (2026-11-05 사장님)
  video: (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden>
      <rect x="18" y="6" width="28" height="50" rx="5" fill="#fff" stroke="#374151" strokeWidth="3" />
      <rect x="23" y="13" width="18" height="30" rx="2" fill="#fde68a" />
      <path d="M29 22v12l10-6z" fill="#e8890c" stroke="#374151" strokeWidth="2" strokeLinejoin="round" />
      <path d="M26 49h12" stroke="#9ca3af" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="14" r="8" fill="#ef4444" />
      <path d="M47 11v6l5-3z" fill="#fff" />
    </svg>
  ),
};

const MORE = [ // 공실뉴스부동산 혜택 (2026-11-05 사장님) — 쇼츠·릴스 편집기 더해 6가지
  { t: "공실등록 20건 · 뉴스 월 4건", d: "광고 공실 20건을 올리고\n내 지역 소식을 공실뉴스 기사로 냅니다.", a: ART.news },
  { t: "AI 매물보고서 · 유리창 홍보지", d: "공실 하나로 손님에게 보낼 보고서와\n사무소 유리창 홍보지를 만듭니다.", a: ART.flyer },
  { t: "공실홈페이지", d: "임대인이 물건을 맡기는\n나만의 홈페이지를 엽니다.", a: ART.intake },
  { t: "부동산 디자인 편집 프로그램", d: "포토샵 파일(PSD)까지 여는 편집기로\n홍보 이미지를 직접 만듭니다.", a: ART.design },
  { t: "쇼츠·릴스 편집기", d: "공실 하나로 60초 쇼츠를 만들고\n유튜브·인스타그램에 바로 올립니다.", a: ART.video },
  { t: "단지 실시간 실거래 알림", d: "찜한 단지에 새 실거래가 뜨면\n바로 알려 드립니다.", a: ART.alert },
];

/** part — 첫 화면(main) · 세부 페이지 3장(sns · homepage · study) (2026-12-07 사장님: 혜택 메뉴 아래 세부 페이지 3장) */
export default function StudioVrewLanding({ part = "main" }: { part?: "main" | "sns" | "homepage" | "study" } = {}) {
  const P = part;
  const M = P === "main";
  /** 세부 페이지에는 금액안내 칸이 없다 — 첫 화면의 금액안내로 */
  const PRICE = "/newsrealty/pricing"; // 금액안내는 따로 된 페이지로 (2026-12-08 사장님)
  const START_HREF = useStartHref();
  const [video, setVideo] = React.useState<string | null>(null);
  const [src, setSrc] = React.useState(0);
  const [shortsStep, setShortsStep] = React.useState(0);
  const [faqOpen, setFaqOpen] = React.useState<number | null>(0); // 공실스터디 자주 묻는 질문 (2026-12-08)
  /* STEP 개요 3개 — 첫 화면에서는 위, 세부 페이지에서는 맨 아래 (2026-12-07) */
  const ovSns = (
    <>
        {/* STEP 1 개요 — SNS 마케팅 자동화 (2026-12-07 사장님: 맨 처음 01 로 대략적인 설명을 먼저) */}
        <section className="sv-ov">
          <div className="num" aria-hidden="true">01</div>
          <div className="head">
            <span className="tag">STEP 1</span>
            <h3 className="hd"><em>하루 10분!</em><br />공실뉴스 SNS 자동화를 경험하세요</h3>
          </div>
          <div className="box">
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg></span>
              <span><b>공실 하나만 고르면</b><br />기사 · 블로그 · SNS 글이 한 번에</span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></svg></span>
              <span><b>유튜브 쇼츠까지</b><br />AI가 함께 만듭니다</span>
            </div>
            <div className="row">
              <span className="ic"><span className="bd">AI</span></span>
              <span>내 ChatGPT · Gemini · Claude로<br /><b>복사 · 붙여넣기만 하면 끝</b></span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m7.5 8.5 2 7 2.5-5.5 2.5 5.5 2-7M7 12h10" /></svg></span>
              <span>대표님의 AI 계정 활용<br /><b>별도의 비용이 들지 않습니다</b></span>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="pic"><img src="/studio-shots/coffee-sns-poster.jpg?v=5" alt="블로그 · 인스타그램 · 스레드 · 유튜브 · 페이스북 글이 완성된 모습" loading="lazy" /></div>
          {M && <div className="more"><Link href="/newsrealty/sns" className="sv-btn line big">SNS 마케팅 자동화 자세히 보기 →</Link></div>}
        </section>
    </>
  );
  const ovHomepage = (
    <>
        {/* STEP 2 개요 — 공실홈페이지 (2026-12-07 사장님: STEP 1과 같은 틀. 사진은 임시, 사장님이 나중에 바꿈) */}
        <section className="sv-ov wide">
          <div className="num" aria-hidden="true">02</div>
          <div className="head">
            <span className="tag">STEP 2</span>
            <h3 className="hd">AI 마케팅 자동화 시대에<br />꼭 필요한 <em>부동산 전용 홈페이지!</em></h3>{/* 2026-12-07 사장님 문구 */}
          </div>
          <div className="box">
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg></span>
              <span><b>디자인을 내 맘대로</b><br />PC · 모바일 홈페이지</span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="m10.8 7.2-4.6 8.6M13.2 7.2l4.6 8.6M7.5 18h9" /></svg></span>
              <span><b>공실네트워크 연동</b><br />공동중개, 임대인물건 자동 업데이트!</span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg></span>
              <span>내가 쓴 공실뉴스 기사가<br /><b>기사 · 칼럼에 자동으로 실립니다</b></span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><rect x="4" y="10" width="5" height="11" /><rect x="10" y="4" width="6" height="17" /><rect x="17" y="13" width="4" height="8" /></svg></span>
              <span>전국아파트/오피스텔/빌라 시세,<br /><b>경매/공매, 분양 정보 자동 업데이트</b></span>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {/* PC · 휴대폰 실제 홈페이지 화면 (2026-12-07 사장님 사진) */}
          <div className="sv-dev">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pc" src="/studio-shots/hp-pc.png" alt="노트북에 띄운 공실홈페이지 PC 화면" loading="lazy" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="mo" src="/studio-shots/hp-mobile.png" alt="휴대폰에 띄운 공실홈페이지 지도 화면" loading="lazy" />
            {/* 공실뉴스 연동 딱지 (2026-12-07 사장님: "공실뉴스와 연동되는 것 보여줘") — 공실뉴스에 올린 공실 · 기사 · 공실네트워크가 홈페이지에 그대로 */}
            <div className="sync">
              <div className="top">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="공실뉴스" />
                <span className="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h15l-4-4M20 15H5l4 4" /></svg></span>
                <b>공실홈페이지</b>
              </div>
              <div className="sub">공실 · 기사 · 공실네트워크 자동 연동</div>
            </div>
          </div>
          {M && <div className="more"><Link href="/newsrealty/homepage" className="sv-btn line big">공실홈페이지 자세히 보기 →</Link></div>}
        </section>
    </>
  );
  const ovStudy = (
    <>
        {/* STEP 3 개요 — 공실스터디 강의 · 부동산 마케팅 활용 (2026-12-07 사장님: 아래 마케팅 칸들을 STEP 1·2와 같은 틀로. 위 메뉴 [부동산마케팅]은 여기로) */}
        <section id="benefits" className="sv-ov" style={{ scrollMarginTop: 80 }}>
          <div className="num" aria-hidden="true">03</div>
          <div className="head">
            <span className="tag">STEP 3</span>
            <h3 className="hd"><em>공실스터디</em>로<br />부동산 마케팅 실력을 키웁니다!</h3>
          </div>
          <div className="box">
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4M10 8.5l4 2-4 2z" /></svg></span>
              <span><b>공실스터디 동영상 강의</b><br />AI 마케팅 · 유튜브 영상 제작</span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4M9 12h6M9 16h4" /></svg></span>
              <span><b>AI 매물보고서 · 유리창 홍보지</b><br />공실 하나로 바로 만듭니다</span>
            </div>
            <div className="row">
              <span className="ic"><span className="bd">PSD</span></span>
              <span>포토샵 파일까지 여는<br /><b>부동산 디자인 편집</b></span>
            </div>
            <div className="row">
              <span className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="m11 9 3 2-3 2z" /></svg></span>
              <span>공실 하나로 60초<br /><b>쇼츠 · 릴스 자동 발행</b></span>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="pic"><img src="/images/study/real-estate-youtube-filming.png" alt="사무소에서 휴대폰으로 유튜브 강의를 찍는 중개사" loading="lazy" /></div>
          {M && <div className="more"><Link href="/newsrealty/study" className="sv-btn line big">공실스터디 자세히 보기 →</Link></div>}
        </section>
    </>
  );
  return (
    <div className="sv">
      <style>{CSS}</style>
      {video && <VideoModal id={video} onClose={() => setVideo(null)} />}

      {M && <>
      {/* 원페이지 — 위 메뉴를 누르면 이 칸들로 내려간다 (2026-11-09 사장님) */}
      <style>{`html{scroll-behavior:smooth}`}</style>
      {/* 1 SNS 자동화 — 여기부터 (2026-11-09 사장님: "공실만 등록하면 뉴스 블로그 SNS까지 여기서부터") */}
      <section id="sns" className="sv-sec" style={{ paddingTop: 48, scrollMarginTop: 80 }}>{/* 맨 위 여백 96 → 48 (2026-12-07 사장님: "너무 넓어서") */}
        {/* 2026-11-09 사장님 문구 — "내 지역 공실! 이제 뉴스로 전달하세요." 대신 */}
        <p className="sv-kicker">내 지역 공실! 이제 <span style={{ color: ACCENT }}>SNS · 뉴스</span>로 전달하세요</p>{/* 2026-11-10 사장님 */}
        <h2 className="sv-h1">공실만 등록하면<br />뉴스 · 블로그 · SNS까지</h2>
        <p className="sv-p">
          공실 하나로 <b>공실뉴스 기사</b>와 <b>블로그 · 인스타그램 · 스레드 · 페이스북</b>,<br />
          <b>유튜브 대본</b>까지 AI가 채웁니다.<br />
          <b>공실뉴스부동산</b>이 되시면 <b>SNS · 뉴스</b> 마케팅이 쉬워집니다!
        </p>
        <div className="sv-btns">
          {/* 2026-11-10 사장님: 왼쪽 [금액안내] · 오른쪽 [공실뉴스부동산 신청 >>] */}
          <a href={PRICE} className="sv-btn line big">금액안내</a>
          <Link href="/newsrealty/pro-apply" className="sv-btn solid big">공실뉴스부동산 신청 &gt;&gt;</Link>
        </div>
        {/* 첫 화면 영상 — 사장님이 만든 studio.mp4 (소리 빼고 줄임, 2026-10-26). 소리 없이 자동 재생 · 반복 */}
        <AutoVideo className="sv-img" style={{ maxWidth: 1060 }} src="/studio-shots/hero.mp4?v=4" poster="/studio-shots/hero-poster.jpg" preload="auto" aria-label="공실뉴스로 블로그 · 인스타그램 · 페이스북 · 스레드에 한 번에 올리는 중개사" />
      </section>

      {/* 공실뉴스부동산이 되면 — 3단계 칸 (2026-11-10 사장님: 맨 위 소개 칸 없애고, 첫 화면 영상과 "클릭 한 번" 사이로 옮김. 위 메뉴 [공실뉴스부동산이란?]은 여기로) */}
      <div id="intro" className="sv-band tight" style={{ scrollMarginTop: 80 }}>
        <section className="sv-sec">
          {/* 2026-12-07 사장님: 문구를 "부동산 마케팅을 함께 합니다!" 로 바꿈 */}
          <h2 className="sv-h2">부동산 마케팅을 함께 합니다!</h2>
          <p className="sv-p">AI 시대, 1~2인 부동산에게 필요한<br />플랫폼을 구축하고, 온라인 마케팅 교육으로 자동화를 완성합니다.</p>
          <div className="sv-steps">
            <div className="sv-step"><div className="n">1</div><div className="t">SNS 마케팅 자동화</div><div className="d">블로그, 인스타그램, 쓰레드, 페이스북<br />유튜브쇼츠까지, 복사/붙여넣기만 하면 끝!</div></div>
            <div className="sv-step"><div className="n">2</div><div className="t">공실네트워크 홈페이지 제공</div><div className="d">임대인이 등록한 공실, 협력부동산의 공동중개<br />물건이 자동으로 네트워크 연동되는 홈페이지!</div></div>
            <div className="sv-step"><div className="n">3</div><div className="t">공실스터디 동영상 강의</div><div className="d">AI 마케팅자동화, 유튜브 영상 제작등<br />시대 흐름에 맞는 강의를 1주 1회 새롭게 시청!</div></div>
          </div>
        </section>
      </div>
      </>}
      {M && ovSns}

      {P === "sns" && <>
      {/* 세부 페이지: 결과 띠를 맨 앞, 개요를 맨 뒤로 (2026-12-07 사장님: "혜택에서 맨 앞과 뒤를 바꿔줘") */}
      {/* 정리 — 회원 후기(흰 바탕) + SNS 뉴스 마케팅 결과(주황 바탕) (2026-12-07 사장님: 3단계 카드 대신, 소감은 위로) */}
      {/* SNS 뉴스 마케팅! 어렵지 않아요 — 주황 바탕 (2026-12-07 사장님: SNS 칸 후기는 뺌) */}
      <div className="sv-band top orange">
        <section className="sv-sec">
          <div className="tags"><span>공실뉴스부동산</span><span>SNS 마케팅 자동화</span></div>
          {/* 2026-12-08 사장님 (전: SNS 뉴스 마케팅! 어렵지 않아요.) */}
          <h2 className="sv-h2">SNS 뉴스 마케팅!<br />바로 시작하세요!</h2>
          <p className="sv-p">블로그 · 인스타그램 · 스레드 · 페이스북, 몰라도 괜찮습니다.<br />대표님은 고르고, 확인하고, 누르기만 하세요.</p>
          {/* 희망찬 결과 — 다섯 곳 글 완성 (2026-12-07 사장님: "SNS마케팅 가능하다", 후기 칸과 합침) */}
          <div className="sv-res">
            <div className="box">
              {/* 노트북 화면 — 뉴스·SNS자동화 (2026-12-07 사장님 첨부 그림) */}
              {/* 2026-12-08 사장님: 노트북 옆에 공실뉴스 앱 화면 — 공실홈페이지 첫 칸과 같은 틀 */}
              <div className="vid hp-devs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="pc" src="/studio-shots/sns-laptop.png" alt="노트북 화면에 띄운 뉴스·SNS자동화 — 블로그·인스타그램·스레드·쇼츠 글을 한 번에" />
                <div className="mo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/newsrealty/sns-hero-app.webp" alt="공실뉴스 앱 화면" />
                </div>
                {/* 2026-12-08 사장님: 기기 아래 작은 글 */}
                <span className="dcap pc-cap">공실뉴스Admin</span>
                <span className="dcap mo-cap">Android 앱</span>
              </div>
              <div className="chips">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="chip"><img className="logo" src="/studio-shots/sns-icons/blog.png" alt="" /><span>블로그</span></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="chip"><img className="logo" src="/studio-shots/sns-icons/instagram.png" alt="" /><span>인스타그램</span></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="chip"><img className="logo" src="/studio-shots/sns-icons/facebook.png" alt="" /><span>페이스북</span></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="chip"><img className="logo" src="/studio-shots/sns-icons/threads.png" alt="" /><span>스레드</span></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="chip"><img className="logo" src="/studio-shots/sns-icons/shorts.png" alt="" /><span>유튜브 쇼츠</span></div>
              </div>
              <p className="msg">어렵게만 느껴졌던 SNS 마케팅, <span className="ar">→</span> <b>이제 대표님도 꾸준히 할 수 있습니다.</b></p>
            </div>
          </div>
          {/* 쓰기 전 준비물 — 작은 글씨 (2026-11-10 사장님) */}
          <p style={{ margin: "28px auto 0", fontSize: 13, color: "#6b7280", lineHeight: 1.7, textAlign: "center" }}>
            * 크롬 웹브라우저가 설치되어 있어야 합니다.<br />
            * 개인이 사용하는 ChatGPT, Gemini, Claude 중 하나가 있어야 합니다.
          </p>
        </section>
      </div>

      {/* SNS 자동화 01~03 (2026-12-07 사장님: STEP 1 정리) — 좌우 · 우좌 · 좌우로 번갈아 */}
      {/* 01 문제 — SNS 안 하는 대표님께 경각심. 숫자는 확인된 출처만 (가짜 데이터 금지) */}
      <div className="sv-zz-band white"> {/* 문제 칸 배경색 없음 (2026-12-07 사장님) */}
        <section className="sv-zz stack">
          <div>
            <div className="sv-lbl prob">AI 스마트폰 시대</div>
            <h2 className="sv-h2">하루 평균 스마트폰 시청 5시간!<br /><span style={{ color: ACCENT }}>대표님은 SNS 광고 하고 계신가요?</span></h2>
            <p className="src">출처: data.ai 2023 모바일 현황 보고서(한국인 하루 앱 사용 약 5시간) · 와이즈앱 2023년 4월(인스타그램 이용자 2,167만 명, 42%)</p>
          </div>
          {/* 빈 SNS 칸 앞에서 막막해하는 중개사 (2026-11-05 사장님 영상, 슬로모션 앞뒤로 반복) */}
          <AutoVideo className="sv-zz-img" src="/studio-shots/sns-frustrated.mp4?v=1" poster="/studio-shots/sns-frustrated-poster.jpg?v=1" preload="metadata" aria-label="블로그·인스타그램·유튜브·스레드 빈 글 칸 앞에서 막막해하는 중개사" />
        </section>
      </div>

      {/* 흐름 — 공실 등록 하나로 블로그·SNS·쇼츠까지, 번호 6단계 가로줄 (2026-12-07 사장님 첨부 모양) */}
      <section className="sv-flow">
        <div className="k">한 번에 이어지는 흐름</div>
        <h2>공실만 등록하면, 쇼츠까지 이어집니다</h2>
        <p className="sub">공실만 등록하면, 블로그 포스팅부터 SNS 작성 그리고 유튜브 쇼츠까지 빠르게 만들어집니다.</p>
        <ol>
          <li><i>01</i><b>공실 등록</b><span>사진·정보 한 번만</span></li>
          <li><i>02</i><b>공실뉴스 기사</b><span>내 공실이 뉴스로</span></li>
          <li><i>03</i><b>네이버 블로그</b><span>블로그 글 완성</span></li>
          <li><i>04</i><b>인스타그램</b><span>사진·글 완성</span></li>
          <li><i>05</i><b>페이스북 · 스레드</b><span>짧은 글 완성</span></li>
          <li><i>06</i><b>유튜브 쇼츠</b><span>쇼츠 영상까지</span></li>
        </ol>
      </section>

      {/* 한 번 등록 → 여러 곳 — 공실 카드 · 보내기 동그라미 · 채널 카드 6장 (2026-12-07 사장님: 부기사 모양 참고, "관리자 페이지에서 다 자동 구성") */}
      {/* 공실 카드에는 가짜 금액·주소를 넣지 않음 — 등록 항목 이름만 */}
      <div className="sv-send-band">
        <section className="sv-send">
          <div className="k">관리자 페이지 자동 구성</div>
          <h2>공실 1건 등록으로, 여섯 곳 글이 자동으로</h2>
          <p className="sub">관리자 페이지에 공실을 등록하면 공실뉴스 기사 · 블로그 · 인스타그램 · 페이스북 · 스레드 · 쇼츠 글이 자동으로 구성됩니다.</p>
          <div className="row">
            <div className="card">
              <span className="tag">공실 1건 등록</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="ph" src="/images/homepage-kinds/intake.jpg" alt="공실 사진" />
              <b>등록한 공실 정보 그대로</b>
              <div className="fields"><span>사진</span><span>위치</span><span>금액</span><span>면적·층</span><span>설명</span></div>
            </div>
            <div className="go" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4 20-7z" /></svg></div>
            <div className="chs">
            <div className="c">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo.png" alt="" /><b>공실뉴스 기사</b><span>내 공실이 뉴스 기사로</span></div>
            <div className="c">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/blog.png" alt="" /><b>네이버 블로그</b><span>검색에 잡히는 블로그 글</span></div>
            <div className="c">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/instagram.png" alt="" /><b>인스타그램</b><span>사진과 글을 함께 구성</span></div>
            <div className="c">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/facebook.png" alt="" /><b>페이스북</b><span>사진·글 게시물 구성</span></div>
            <div className="c">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/threads.png" alt="" /><b>스레드</b><span>짧은 글로 소식 전달</span></div>
            <div className="c">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/shorts.png" alt="" /><b>유튜브 쇼츠</b><span>공실 쇼츠 영상 제작</span></div>
            </div>
          </div>
        </section>
      </div>

      {/* 02 해결 — 영상 왼쪽 · 글 오른쪽 (2026-12-07 사장님: 02~03도 좌우로) */}
      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">SNS 자동화 01</div>
            <h2 className="sv-h2">클릭 한 번으로<br />블로그 · 인스타그램<br />페이스북 · 스레드까지</h2>
            <p className="sv-p">공실을 고르고 <b>[한 번에 쓰기]</b>만 누르세요.<br /><b>공실뉴스 기사 · 네이버 블로그 · 인스타그램 · 페이스북 · 스레드</b> 글이 동시에 완성됩니다.<br />채널마다 따로 쓸 필요 없이, [발행]만 누르면 포스팅 끝.</p>
          </div>
          {/* 네이버 블로그 자동 채우기 영상 — 사장님이 찍은 naver.mp4 (소리 빼고 줄임, 2026-10-26) */}
          <AutoVideo className="sv-zz-img" src="/studio-shots/sns.mp4" poster="/studio-shots/sns-poster.jpg" preload="metadata" aria-label="공실뉴스가 네이버 블로그 글을 채우는 화면" />
        </section>
      </div>

      {/* 03 쇼츠 · 릴스 자동 제작 (2026-12-07 사장님: 복사·붙여넣기 대신). 글 왼쪽 · 영상 오른쪽 */}
      <div className="sv-zz-band">
        <section className="sv-zz">
          <div>
            <div className="sv-lbl">SNS 자동화 02</div>
            <h2 className="sv-h2">유튜브 쇼츠 · 릴스<br />자동 제작</h2>
            <p className="sv-p">
              등록된 공실이 <b>바로 영상으로 제작</b>됩니다.<br />
              <b>100여 개의 성우 목소리</b>와 <b>드론 영상 · 저작권 무료 음악 · 각종 템플릿</b>까지 활용해<br />
              쇼츠 · 릴스 영상을 만드세요.
            </p>
          </div>
          {/* 사장님이 찍은 실제 화면 (2026-11-09) — 공실을 고르고 테마를 누르면 60초 쇼츠, 이름·메일 흐림, 소리 뺌 */}
          <AutoVideo className="sv-zz-img" src="/studio-shots/shorts.mp4?v=1" poster="/studio-shots/shorts-poster.jpg?v=1" preload="metadata" aria-label="공실을 고르고 테마를 누르면 60초 쇼츠가 만들어지는 실제 화면" />
        </section>
      </div>

      {/* 04 비용 — 회원 본인 AI 계정으로 쓴다, 서버 API 키 안 씀 (2026-12-07 사장님). 그림 왼쪽 · 글 오른쪽, 흰 바탕 */}
      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">SNS 자동화 03</div>
            <h2 className="sv-h2">내가 사용 중인 AI를 활용해<br /><span style={{ color: ACCENT }}>추가 토큰 · API 비용 없음!</span></h2>
            <p className="sv-p">
              대표님이 이미 쓰고 계신 <b>ChatGPT · Gemini · Claude</b>로 글을 씁니다.<br />
              따로 AI 토큰을 충전하거나 API 키를 발급받을 필요가 없습니다.
            </p>
          </div>
          {/* 그림 — 내 AI 계정 셋 (실제 화면 아님, 설명 그림) */}
          <div className="sv-ai">
            <div className="hd">내 AI로 글쓰기</div>
            {[
              { n: "ChatGPT", c: "#10a37f" },
              { n: "Gemini", c: "#4285f4" },
              { n: "Claude", c: "#d97757" },
            ].map((a) => (
              <div key={a.n} className="row"><span className="dot" style={{ background: a.c }}>{a.n[0]}</span><span className="nm">{a.n}</span><span className="tg">내 계정</span></div>
            ))}
            <div className="ft"><span>추가 토큰 <b>0원</b></span><span>API 키 <b>필요 없음</b></span></div>
          </div>
        </section>
      </div>

      <div className="sv-ov-band">{ovSns}</div> {/* 세부 페이지 맨 아래 개요 — 연한 배경 · 큰 번호 없음 (2026-12-07 사장님) */}

      {/* 이런 고민, 있으셨죠? — 부기사 고객사례 모양 참고. 실제 후기가 아니라 "흔한 고민"으로 표시 (이름·사진 없음, 가짜 후기 금지 · 2026-12-07 사장님 승인). 실제 회원 후기가 모이면 같은 자리를 바꾼다 */}
      <section className="sv-ba">
        <div className="k">대표님들의 흔한 고민</div>
        <h2>이런 고민, 있으셨죠?</h2>
        <p className="sub">공실뉴스 SNS 자동화가 이렇게 바꿔 드립니다.</p>
        <div className="grid">
          <div className="ba">
            <div className="hd"><span className="ic">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/blog.png" alt="" /></span><div><b>블로그가 부담스러운 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“블로그 글 하나 쓰는 데 반나절이 가요.”</p>
            <div className="b"><i>BEFORE</i><span>글 하나 쓰는 데 한참 걸림</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>공실 고르고 [한 번에 쓰기]로 완성</span></div>
          </div>
          <div className="ba">
            <div className="hd"><span className="ic">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/instagram.png" alt="" /></span><div><b>SNS가 벅찬 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“인스타·페북·스레드, 채널마다 따로 쓰기 벅차요.”</p>
            <div className="b"><i>BEFORE</i><span>채널마다 글을 따로 씀</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>여러 채널 글이 함께 완성</span></div>
          </div>
          <div className="ba">
            <div className="hd"><span className="ic">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/studio-shots/sns-icons/shorts.png" alt="" /></span><div><b>영상이 막막한 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“쇼츠가 좋다는데, 영상은 엄두가 안 나요.”</p>
            <div className="b"><i>BEFORE</i><span>영상은 엄두가 안 남</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>AI와 함께 공실 쇼츠 제작</span></div>
          </div>
          <div className="ba">
            <div className="hd"><span className="ic ai">AI</span><div><b>AI 비용이 걱정인 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“AI를 쓰려면 돈이 더 드는 거 아닌가요?”</p>
            <div className="b"><i>BEFORE</i><span>API 키·토큰 충전이 걱정</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>내 AI 계정으로 추가 비용 0원</span></div>
          </div>
        </div>
      </section>
      </>}
      {M && ovHomepage}

      {P === "homepage" && <>
      <div className="sv-hp">{/* 공실홈페이지 페이지 전체 하늘색 계통 (2026-12-08 사장님) */}
      {/* 세부 페이지: 결과 띠를 맨 앞, 개요를 맨 뒤로 (2026-12-07 사장님: "혜택에서 맨 앞과 뒤를 바꿔줘") */}
      {/* 공실홈페이지 정리 — 회원 후기(흰 바탕) + 결과(주황 바탕), SNS 자동화와 같은 틀 (2026-12-07 사장님) */}
      {/* 홈페이지 후기 칸은 뺌 (2026-12-07 사장님) */}
      <div className="sv-band top blue">
        <section className="sv-sec">
          <div className="tags"><span>공실뉴스부동산</span><span>공실홈페이지</span></div>
          {/* 2026-12-08 사장님 (전: AI 마케팅 자동화! 최적화된 공실홈페이지) */}
          <h2 className="sv-h2">매물이 업데이트되는<br />공실홈페이지!</h2>
          {/* 2026-12-08 사장님 (전: 블로그·인스타그램·쇼츠 글의 링크가 모두 내 홈페이지로 모입니다. / 홈페이지가 있어야, …) */}
          <p className="sv-p">홈페이지가 있어야, SNS 마케팅 자동화가 완성됩니다.<br />내가 등록한 매물/뉴스뿐만 아니라 네트워크 매물까지 업데이트됩니다.</p>
          <div className="sv-res">
            <div className="box">
              {/* 실제 공실홈페이지(빌드온) PC + 휴대폰 화면 (2026-12-08 사장님: "공실홈페이지와 모바일 보여줘 빌드온"). 예전: AI 그림 hp-hero-flow.webp */}
              <div className="vid hp-devs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="pc" src="/studio-shots/hp-pc.png" alt="노트북으로 본 공실홈페이지(빌드온) 첫 화면" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="mo"><img src="/studio-shots/hp-feat/home-mo.webp" alt="휴대폰으로 본 공실홈페이지(빌드온) 첫 화면" /></div>
                {/* 2026-12-08 사장님: PC 아래 작은 글 */}
                <span className="dcap pc-cap">부동산홈페이지 PC 모바일</span>
              </div>
              <div className="chips">
                <div className="chip"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></svg><span>추천공실</span></div>
                <div className="chip"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="m10.8 7.2-4.6 8.6M13.2 7.2l4.6 8.6M7.5 18h9" /></svg><span>공실네트워크</span></div>
                <div className="chip"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg><span>기사 · 칼럼</span></div>
                <div className="chip"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4M12 11v6M9 14h6" /></svg><span>물건 접수</span></div>
                <div className="chip"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg><span>문의하기</span></div>
              </div>
              <p className="msg">SNS 글 → 내 공실홈페이지 → 손님 문의, <b>이제 하나로 이어집니다.</b></p> {/* 2026-12-07 사장님: 홈페이지가 있어야 자동화 */}
            </div>
          </div>
          <p style={{ margin: "28px auto 0", fontSize: 13, color: "#6b7280", lineHeight: 1.7, textAlign: "center" }}>
            * 공실뉴스부동산 회원에게 공실홈페이지가 제공됩니다.
          </p>
        </section>
      </div>

      {/* 공실홈페이지 문제 칸 — SNS 페이지와 같은 모양, 파란색 (2026-12-08 사장님: "공실홈페이지 문제 제기"). 흔한 고민으로, 가짜 후기 아님 */}
      <section className="sv-worry blue">
          <div className="w w1 l">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></svg></span>
            <div className="cd"><small>홈페이지 현장 고민 01</small><b>홈페이지 만들기가<br />어렵고 부담돼요</b><span>제작비·관리비가 들고, 고칠 때마다 업체에 맡깁니다.</span></div>
            <div className="sol"><em>공실뉴스</em>회원이면 공실홈페이지 바로 제공</div>
          </div>
          <div className="w w2 r">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg></span>
            <div className="cd"><small>홈페이지 현장 고민 02</small><b>같은 매물을<br />여기저기 따로 올려요</b><span>홈페이지와 플랫폼에 매물을 하나하나 다시 올립니다.</span></div>
            <div className="sol"><em>공실뉴스</em>공실 등록하면 홈페이지에 자동 반영</div>
          </div>
        <div className="mid">
          <div className="k">홈페이지가 없다면</div>
          <h2>SNS 글이 많아져도,<br /><span>손님은 어디로 가야 할까요?</span></h2>
        </div>
          <div className="w w3 l">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg></span>
            <div className="cd"><small>홈페이지 현장 고민 03</small><b>SNS 글을 올려도<br />문의로 이어지지 않아요</b><span>링크를 걸 내 홈페이지가 없어 손님이 머물 곳이 없습니다.</span></div>
            <div className="sol"><em>공실뉴스</em>SNS 글 링크가 내 홈페이지로</div>
          </div>
          <div className="w w4 r">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="m10.8 7.2-4.6 8.6M13.2 7.2l4.6 8.6M7.5 18h9" /></svg></span>
            <div className="cd"><small>홈페이지 현장 고민 04</small><b>보여 줄 매물이<br />적어서 비어 보여요</b><span>내 매물만으로는 홈페이지가 허전합니다.</span></div>
            <div className="sol"><em>공실뉴스</em>공실네트워크 매물까지 함께 노출</div>
          </div>
      </section>

      {/* 주요 기능 — 기능을 누르면 PC · 휴대폰 실제 화면 (2026-12-08 사장님: 부기사 모양) */}
      <HpFeatureTabs />

      {/* 공실홈페이지 vs 일반 부동산 홈페이지 (2026-12-08 사장님: 부기사 솔루션 비교 모양) */}
      <HpCompare />

      {/* 공실홈페이지 01~04 — 위 개요 4가지와 같은 순서 (2026-12-07 사장님: 7개 → 4개로 줄임), 좌우 · 우좌로 번갈아 (2026-12-07 사장님: "내용에 관련된 것 7가지를 이렇게". 사진은 임시) */}
      <div className="sv-zz-band sky">
        <section className="sv-zz">
          <div>
            <div className="sv-lbl">공실홈페이지 01</div>
            <h2 className="sv-h2">디자인을 내 맘대로<br />PC · 모바일 홈페이지</h2>
            <p className="sv-p">
              <b>로고 · 색상 · 첫 화면 사진 · 영상</b>을 내 마음대로 꾸밉니다.<br />
              홈 · 추천공실 · 기사·칼럼 · 물건 접수 · 문의하기까지, 메뉴가 갖춰진 홈페이지를 바로 씁니다.
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/manual/realtor/img/06-04-homepage-preview.png" alt="공실홈페이지 PC 첫 화면 미리보기" loading="lazy" />
        </section>
      </div>

      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">공실홈페이지 02</div>
            <h2 className="sv-h2">공실네트워크 연동<br />공동중개 · 임대인물건 자동 업데이트</h2>
            <p className="sv-p">
              다른 부동산이 광고 중인 공실이 내 홈페이지에 <b>공동중개 매물</b>로 함께 보입니다.<br />
              보여 줄 매물 종류는 골라서 켜고 끕니다.
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img tall" src="/manual/realtor/img/hp-06-network.png" alt="공실홈페이지 설정 — 공실네트워크 매물 종류 고르기" loading="lazy" />
        </section>
      </div>

      <div className="sv-zz-band sky">
        <section className="sv-zz">
          <div>
            <div className="sv-lbl">공실홈페이지 03</div>
            <h2 className="sv-h2">내가 쓴 공실뉴스 기사가<br />기사 · 칼럼에 자동으로</h2>
            <p className="sv-p">
              공실뉴스에 낸 내 기사가 승인되면 홈페이지 <b>기사 · 칼럼</b>에 자동으로 실립니다.<br />
              손님은 대표님이 쓴 지역 소식을 보고 믿고 연락합니다.
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/studio-shots/f-news-1.webp" alt="공실 하나로 공실뉴스 기사를 쓰는 화면" loading="lazy" />
        </section>
      </div>

      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">공실홈페이지 04</div>
            <h2 className="sv-h2">전국 시세 · 경매 · 분양<br />정보 자동 업데이트</h2>
            <p className="sv-p">
              <b>전국 아파트 · 오피스텔 · 빌라 시세</b>, <b>경매 · 공매</b>, <b>분양</b> 정보가 자동으로 업데이트됩니다.<br />
              대표님이 따로 챙기지 않아도 내 홈페이지 정보가 늘 새것입니다.
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/images/study/real_gongsil_map.png" alt="지도 위에 경매 · 공매 매물이 표시된 화면" loading="lazy" />
        </section>
      </div>

      <div className="sv-ov-band">{ovHomepage}</div>

      {/* 이런 고민, 있으셨죠? — SNS 페이지와 같은 모양, 파란색 (2026-12-08 사장님: "홈페이지에서도"). 흔한 고민, 가짜 후기 아님 */}
      <section className="sv-ba">
        <div className="k">대표님들의 흔한 고민</div>
        <h2>이런 고민, 있으셨죠?</h2>
        <p className="sub">공실홈페이지가 이렇게 바꿔 드립니다.</p>
        <div className="grid">
          <div className="ba">
            <div className="hd"><span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></svg></span><div><b>제작비가 걱정인 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“홈페이지 하나 만드는 데 비용이 너무 들어요.”</p>
            <div className="b"><i>BEFORE</i><span>제작비 · 관리비가 부담</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>공실뉴스부동산이면 공실홈페이지 무료</span></div>
          </div>
          <div className="ba">
            <div className="hd"><span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg></span><div><b>매물 등록이 번거로운 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“홈페이지, 플랫폼에 매물을 따로따로 올려요.”</p>
            <div className="b"><i>BEFORE</i><span>같은 매물을 곳곳에 다시 등록</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>공실 등록하면 홈페이지에 자동 반영</span></div>
          </div>
          <div className="ba">
            <div className="hd"><span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="m10.8 7.2-4.6 8.6M13.2 7.2l4.6 8.6M7.5 18h9" /></svg></span><div><b>홈페이지가 허전한 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“내 매물만으로는 보여 줄 게 적어요.”</p>
            <div className="b"><i>BEFORE</i><span>매물이 적어 비어 보임</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>공실네트워크 매물까지 함께 노출</span></div>
          </div>
          <div className="ba">
            <div className="hd"><span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="#1d84e8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg></span><div><b>정보 관리가 벅찬 대표님</b><small>흔한 고민</small></div></div>
            <p className="q">“시세 · 경매 소식까지 챙길 시간이 없어요.”</p>
            <div className="b"><i>BEFORE</i><span>정보를 직접 찾아서 올림</span></div>
            <div className="ar" aria-hidden="true">↓</div>
            <div className="a"><i>AFTER</i><span>시세 · 경매 · 분양 정보 자동 업데이트</span></div>
          </div>
        </div>
      </section>
      </div> {/* 세부 페이지 맨 아래 개요 — 연한 배경 · 큰 번호 없음 (2026-12-07 사장님) */}
      </>}
      {M && ovStudy}

      {P === "study" && <>
      {/* 첫 칸 — 강의 현장 사진을 화면 가득 + 어둡게 덮고 흰 글씨 (2026-12-08 사장님: 참고 화면처럼 "메인을 이렇게").
          사진은 임시(강남 AI 실무특강 현장) — 사장님이 AI로 만든 사진을 주시면 STUDY_HERO_BG 만 바꾼다.
          예전: 녹색 띠 + 누끼 강사·휴대폰 화면 + 칩 5개 */}
      <div className="sv-phero" style={{ backgroundImage: `url(${STUDY_HERO_BG})` }}>
        <div className="in">
          {/* "공실뉴스부동산 / 공실스터디" 줄 뺌 (2026-12-08 사장님) */}
          {/* 2026-12-08 사장님 (전: 공실뉴스 편집장이 직접 알려드리는 부동산 마케팅 강의) */}
          {/* "오프라인 강의를 온라인으로"는 노트북·휴대폰 모형 아래로 옮김 (2026-12-08 사장님) */}
          {/* 제목 위 딱지 — 공실홈페이지 첫 칸과 같은 모양 (2026-12-08 사장님) */}
          <div className="tags"><span>공실뉴스부동산</span><span>공실스터디</span></div>
          <h1>부동산마케팅,<br /><em>함께 하면 쉬워집니다.</em></h1>
          <p className="lead">점점 빠르게 변하는 AI 시대!<br />부동산 마케팅에 필요한 강의를<br />공실뉴스 편집장이 직접 알려드립니다.</p>
          <a href="#study-more" className="go">강의 둘러보기 <span aria-hidden>↓</span></a>
        </div>
        {/* 노트북 + 휴대폰 모형 — 실제 특강 상세 화면(study_read) (2026-12-08 사장님: "PC 모바일 mock up") */}
        <div className="mock" aria-hidden>
          <div className="lap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="scr"><img src="/images/study/study-mock-pc.webp" alt="" /></div>
            <div className="base" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="ph"><img src="/images/study/study-mock-mo.webp" alt="" /></div>
          <p className="mcap">오프라인 강의를 온라인에서...</p>
          {/* 배경 사진 설명 — 작게, "오프라인 강의를 온라인으로"와 같은 줄 (2026-12-08 사장님) */}
          <p className="pcap">강남구청 AI 부동산 마케팅 특강</p>
        </div>
        {/* 오른쪽 아래 글씨(부동산 마케팅 강의 현장 / 혼자 배우기 어려웠던…) 뺌 (2026-12-08 사장님) */}
      </div>

      {/* 부동산특강 문제 칸 — SNS·공실홈페이지와 같은 모양, 녹색 (2026-12-08 사장님: "가운데에 문제 제기"). 흔한 고민으로, 가짜 후기 아님 */}
      <section id="study-more" className="sv-worry green" style={{ scrollMarginTop: 80 }}>
          <div className="w w1 l">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4M10 8.5l4 2-4 2z" /></svg></span>
            <div className="cd"><small>부동산 현장 고민 01</small><b>AI 강의가<br />너무 많아요</b><span>챗GPT, Gemini… 매주 새것이 나와 뭐부터 봐야 할지 모릅니다.</span></div>
            <div className="sol"><em>공실스터디</em>실무에 필요한 것만 골라 드려요</div>
          </div>
          <div className="w w2 r">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></svg></span>
            <div className="cd"><small>부동산 현장 고민 02</small><b>배워도<br />우리 일엔 못 써요</b><span>일반 AI 강의는 중개 업무와 동떨어져 있습니다.</span></div>
            <div className="sol"><em>공실스터디</em>내 공실·매물로 바로 따라 합니다</div>
          </div>
        <div className="mid">
          <div className="k">부동산 현장의 고민</div>
          <h2>AI 강의는 쏟아지는데,<br /><span>정작 뭘 배워야 할지 모르겠죠?</span></h2>
          <p style={{ fontSize: 17, color: "#4b5563", margin: 0 }}>부동산 실무에 필요한 것만 골라 1주일에 1번 알려드립니다.</p>
        </div>
          <div className="w w3 l">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="m11 9 3 2-3 2z" /></svg></span>
            <div className="cd"><small>부동산 현장 고민 03</small><b>영상은<br />엄두가 안 나요</b><span>쇼츠·릴스를 찍고 편집하는 법을 어디서 배워야 할지 모릅니다.</span></div>
            <div className="sol"><em>공실스터디</em>촬영부터 편집까지 단계별로</div>
          </div>
          <div className="w w4 r">
            <span className="av"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M8 14l2.5 2.5L16 12" /></svg></span>
            <div className="cd"><small>부동산 현장 고민 04</small><b>혼자 하다<br />금방 멈춰요</b><span>한두 번 해 보다 바빠서 흐지부지됩니다.</span></div>
            <div className="sol"><em>공실스터디</em>1주일에 1번, 꾸준히 함께</div>
          </div>
      </section>

      {/* 강의 세 갈래 — 마케팅 · AI 실무 · 유튜브 (2026-12-08 사장님: "솔루션을 이렇게, 섹션을 나눠서"). 주제는 특강 상세·혜택 목록에 있는 것만 */}
      <section className="sv-lec">
        <div className="k">공실스터디 강의</div>
        <h2>부동산 실무에 필요한 강의, 공실스터디에서</h2>
        <p className="lead">마케팅부터 AI 활용, 유튜브 영상까지 세 갈래로 배웁니다.</p>
        <div className="grid">
          <Link href="/study" className="c a">
            <h3>부동산 마케팅 강의</h3>
            <p>블로그 · SNS · 뉴스로<br />내 사무소와 공실을 알리는 법</p>
            <div className="tags"><span>네이버 블로그</span><span>인스타그램</span><span>스레드 · 페이스북</span><span>공실뉴스 기사</span><span>매물보고서 · 홍보지</span></div>
            <div className="art" aria-hidden><span><svg viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" /></svg></span><span className="on"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4z" /><path d="M22 2 11 13" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 8h10M7 12h10M7 16h6" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#0f7a4c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></svg></span></div>
            <div className="go"><i>→</i></div>
          </Link>
          <Link href="/study" className="c b">
            <h3>AI 중개 실무 활용법</h3>
            <p>챗GPT · Gemini로<br />중개 업무를 빠르고 쉽게</p>
            <div className="tags"><span>매물 홍보 글</span><span>고객 상담 자동화</span><span>단지 · 시세 분석</span><span>전세 · 월세 지역 정보</span><span>실무 프롬프트 자료</span></div>
            <div className="art" aria-hidden><span><svg viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H6v18h12V7z" /><path d="M14 3v4h4M9 12h6M9 16h4" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 4-6 3v13l6-3 6 3 6-3V4l-6 3z" /><path d="M9 4v13M15 7v13" /></svg></span><span className="on"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 10h4v4h-4z" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" /></svg></span></div>
            <div className="go"><i>→</i></div>
          </Link>
          <Link href="/study" className="c c3">
            <h3>유튜브 제작 · 편집</h3>
            <p>스마트폰 촬영부터<br />AI 편집까지 순서대로</p>
            <div className="tags"><span>스마트폰 매물 촬영</span><span>브루AI · 캡컷 편집</span><span>AI 대본</span><span>쇼츠 · 릴스</span><span>드론 영상</span></div>
            <div className="art" aria-hidden><span><svg viewBox="0 0 24 24" fill="none" stroke="#e11d48" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="m11 9 3 2-3 2z" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#e11d48" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#e11d48" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4" /></svg></span><span className="on"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="3" /><path d="m10 9 5 3-5 3z" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#e11d48" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></span><span><svg viewBox="0 0 24 24" fill="none" stroke="#e11d48" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="5" cy="5" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="5" cy="19" r="2.5" /><circle cx="19" cy="19" r="2.5" /><rect x="9" y="9" width="6" height="6" rx="1.5" /><path d="M7 7l2 2M17 7l-2 2M7 17l2-2M17 17l-2-2" /></svg></span></div>
            <div className="go"><i>→</i></div>
          </Link>
        </div>
      </section>

      {/* 강사 소개 — 강의 세 갈래 아래로 옮김 (2026-12-08 사장님: "위치 바꿔줘") */}
      <section className="sv-worry green" style={{ paddingTop: 0, paddingBottom: 110 }}>
        {/* 강사 소개 — 특강 상세(study_read?id=7c54c3ca…) 강사진 소개와 같은 사진·경력 (2026-12-08 사장님: "이거 참고해서") */}
        {/* 강사 카드 위 제목 (2026-12-08 사장님) */}
        <h3 className="who-h">공실뉴스 편집장이<br /><span>꾸준히 대표님의 마케팅을 함께 합니다.</span></h3>
        <div className="who">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://aijfktzqtnwhfotfwcka.supabase.co/storage/v1/object/public/lecture-media/content/7c54c3ca-6aa6-4663-978a-fea4a3ee74df/1795746993666-2orcet.webp" alt="공실뉴스 편집장" loading="lazy" />
          <div>
            <span className="tg">온라인 강의</span>
            {/* 2026-12-08 사장님: "파트너 강사 아니야" → "그냥 김이사 / 공실뉴스 편집장" (전: 공실뉴스 편집장 / 공실뉴스 공인 파트너 강사) */}
            <h3>김이사</h3>
            <p className="role">공실뉴스 편집장</p>
            <ul>
              <li><b>(현)</b>공실뉴스 편집장</li>
              <li><b>(현)</b>서울벤처대학원대학교 강사</li>
              <li><b>(전)</b>공실닷컴 마케팅이사</li>
              <li><b>(전)</b>교통방송 PD</li>
              <li><b>(전)</b>드림프로덕션 대표</li>
              <li>시드니대학원 아키텍처 석사</li>
              <li>뉴잉글랜드대학교 신문방송 학사</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 부동산마케팅 01~05 — 좌우 · 우좌로 번갈아 (2026-12-07 사장님: 예전 혜택 칸들을 옮김, 사진은 임시) */}
      <div className="sv-zz-band gray">
        <section className="sv-zz">
          <div>
            <div className="sv-lbl">부동산마케팅 01</div>
            {/* 2026-12-08 사장님 (전: 배우고 바로 쓰는 공실스터디 동영상 강의 / AI 마케팅 자동화 · 유튜브 영상 제작 등 시대 흐름에 맞는 강의를 1주 1회 새롭게 시청합니다.) */}
            <h2 className="sv-h2">서울벤처대학원대학교<br />부동산 마케팅 강의를 온라인으로!</h2>
            <p className="sv-p">
              <b>강남 · 서초 부동산 대표님</b>이 배웠던 오프라인 강의를<br />
              온라인 강의로 만날 수 있습니다.
            </p>
            {/* 금액안내 · 신청 단추 뺌 (2026-12-08 사장님) */}
          </div>
          {/* 사진: 서울벤처대학원대학교 강의 현장 — 사장님이 주신 실제 사진 (2026-12-08) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/images/study/seoul-venture-lecture-class.webp" alt="서울벤처대학원대학교 부동산 마케팅 강의 현장" loading="lazy" />
        </section>
      </div>

      {/* 공실등록 20건 · 뉴스 월 4건 (2026-11-05 사장님: 혜택 순서대로) */}
      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">부동산마케팅 02</div>
            {/* 2026-12-08 사장님 (전: 공실등록 20건 · 뉴스 월 4건 / 광고 공실을 20건까지 올리고, 내 지역 소식을 한 달 4건 공실뉴스 기사로 냅니다. 공실 하나를 고르면 기사 · 블로그 · SNS 글을 AI가 함께 씁니다.) */}
            <h2 className="sv-h2">AI 부동산 마케팅<br />자동화 강의</h2>
            <p className="sv-p"><b>공실뉴스 자동화 관리자</b>를 이용해, 손님 전화로 연결되는<br /><b>블로그 · 인스타그램 · 스레드 · 릴스</b> 만드는 법을 배웁니다.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/studio-shots/f-news-web.webp" alt="공실뉴스 기사 쓰기 화면" loading="lazy" />
        </section>
      </div>

      {/* AI 매물보고서 · 유리창 홍보지 */}
      <div className="sv-zz-band gray">
        <section className="sv-zz">
          <div>
            <div className="sv-lbl">부동산마케팅 03</div>
            <h2 className="sv-h2">AI 매물보고서<br />유리창 홍보지</h2>
            {/* 2026-12-08 사장님 (전: 다양한 디자인 · 컬러를 골라 온라인 · 오프라인 매물보고서를 만듭니다. 건축물대장 · 시세현황까지 AI가 자동으로 작성합니다. 사무소 유리창에 붙일 매물 홍보지도 공실 하나로 바로 만듭니다.) */}
            <p className="sv-p"><b>매매보고서 · 전단지 · 홍보지 · 명함</b> 등<br />부동산 마케팅 실무에 필요한 작업을 함께 배웁니다.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/studio-shots/home-report.webp" alt="AI 매물보고서 화면" loading="lazy" />
        </section>
      </div>

      {/* 유튜브 동영상 만들기 — 03과 04 사이에 새로 (2026-12-08 사장님). 사진은 임시 */}
      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">부동산마케팅 04</div>
            <h2 className="sv-h2">유튜브 동영상<br />만들기</h2>
            <p className="sv-p">손님 전화로 연결될 수 있는<br /><b>유튜브 영상 제작 및 운영법</b>을 알려드립니다.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sv-zz-img" src="/images/study/benefit-youtube-hero-woman.webp" alt="컴퓨터로 유튜브 영상을 편집하는 중개사" loading="lazy" />
        </section>
      </div>

      {/* 활용 프로그램 구역 제목 — 디자인 편집 · 쇼츠 자동 발행기를 묶음 (2026-12-08 사장님: "활용프로그램이라고 섹션을 주고") */}
      <section className="sv-sec" style={{ paddingTop: 120 }}>
        <h2 className="sv-h2" style={{ margin: 0 }}>활용 프로그램</h2>
      </section>

      {/* 뉴스·SNS자동화 칸 뺌 (2026-12-08 사장님: "없애줘") */}
      {/* 디자인 편집 — 왼쪽 글 아래 목록, 오른쪽 그림이 바뀐다 (2026-11-05 실무 소스와 합침) */}
      <div className="sv-zz-band gray" style={{ marginTop: 56 }}>
        <section className="sv-zz">
          <div>
            <div className="sv-lbl">활용 프로그램 01</div>
            {/* 2026-12-08 사장님 (전: 부동산마케팅 05 · 부동산에 꼭 맞춘 디자인 편집 프로그램) */}
            <h2 className="sv-h2">포토스페이스 (PSD)</h2>
            <p className="sv-p"><b>유튜브 썸네일 · 인스타 카드 · 명함 · 유리창 홍보지</b>까지.<br />포토샵(PSD) 파일과도 호환됩니다. 실무에 꼭 필요한 <b>소스 · 템플릿</b>도 저작권 걱정 없이 한번에.</p>
            <ul className="sv-src-list">
              {SOURCES.map((x, i) => (
                <li key={x.t}><button type="button" className={i === src ? "on" : ""} onClick={() => setSrc(i)}>{ico(x.i)}{x.t}</button></li>
              ))}
            </ul>
          </div>
          <div className="sv-src-view">
            {SOURCES[src].src
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={SOURCES[src].src} alt={SOURCES[src].t} />
              : <div className="sv-shot" style={{ aspectRatio: "16 / 10", margin: 0 }}>{SOURCES[src].t} 화면 자리</div>}
          </div>
        </section>
      </div>

      {/* 쇼츠 자동 발행기 (2026-11-09 사장님). 실제 기능대로: 공실 하나로 60초 쇼츠 → 도우미가 올리기 칸 채움 → 게시는 회원 */}
      <div className="sv-zz-band white">
        <section className="sv-zz rev">
          <div>
            <div className="sv-lbl">활용 프로그램 02</div>
            {/* 2026-12-08 사장님 (전: 쇼츠 자동 발행기) */}
            <h2 className="sv-h2">쇼츠릴스 스튜디오</h2>
            <p className="sv-p">공실 하나로 <b>60초 쇼츠</b>를 만들고,<br /><b>유튜브 쇼츠 · 인스타그램 릴스 · 스레드 · 페이스북</b>에 올립니다.</p>
            <ul className="sv-src-list">
              {SHORTS_STEPS.map((x, i) => (
                <li key={x.t}>
                  <button type="button" className={i === shortsStep ? "on" : ""} onClick={() => setShortsStep(i)}>
                    <span style={{ flex: "0 0 auto", width: 26, height: 26, borderRadius: "50%", background: i === shortsStep ? ACCENT : "#e5e7eb", color: i === shortsStep ? "#fff" : "#6b7280", fontSize: 13, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                    {x.t}
                  </button>
                  {i === shortsStep && <p style={{ margin: "4px 18px 8px 56px", fontSize: 14.5, lineHeight: 1.6, color: "#6b7280" }}>{x.d}</p>}
                </li>
              ))}
            </ul>
          </div>
          {/* 사장님이 찍은 실제 화면 (2026-11-09) — 위쪽 이름·메일은 흐림, 소리 뺌 */}
          <AutoVideo className="sv-zz-img" src="/studio-shots/shorts.mp4?v=1" poster="/studio-shots/shorts-poster.jpg?v=1" preload="metadata" aria-label="공실을 고르고 테마를 누르면 60초 쇼츠가 만들어지는 실제 화면" />
        </section>
      </div>

      {/* 유튜브 편집 스튜디오 칸 뺌 (2026-12-08 사장님: "없애줘") */}

      {/* 부동산마케팅 정리 — 회원 후기(흰 바탕) + 결과(주황 바탕), STEP 1·2와 같은 틀 (2026-12-07 사장님) */}
      {/* 후기 — 보고서 · 포토studio 이야기 (실제 회원 글만 REVIEWS) */}
      <section id="reviews" className="sv-sec" style={{ scrollMarginTop: 80 }}>
        <Reviews items={MARKETING_REVIEWS} />
      </section>
      <div className="sv-ov-band green">{ovStudy}</div> {/* 세부 페이지 맨 아래 개요 — 연한 배경 · 큰 번호 없음 (2026-12-07 사장님) */}
      {/* 자주 묻는 질문 5개 — 왼쪽 제목, 오른쪽 펼침 목록 (2026-12-08 사장님: 참고 화면처럼). 답은 이 페이지·특강 상세에 적힌 사실만 */}
      <section className="sv-faq">
        <div className="hd">
          <div className="k">FAQ</div>
          <h2>자주 묻는 질문</h2>
          <p>공실스터디 강의에 대해 많이 물어보시는 것들입니다.</p>
        </div>
        <div className="list">
          {STUDY_FAQ.map((x, i) => (
            <div key={x.q} className={"it" + (faqOpen === i ? " on" : "")}>
              <button type="button" onClick={() => setFaqOpen(faqOpen === i ? null : i)} aria-expanded={faqOpen === i}>
                <span>{x.q}</span><i aria-hidden>{faqOpen === i ? "×" : "+"}</i>
              </button>
              {faqOpen === i && <p>{x.a}</p>}
            </div>
          ))}
        </div>
      </section>
      </>}
      {M && <>
      {/* 8 활용 사례 */}
      <div style={{ background: ACCENT_SOFT, marginTop: 120, paddingBottom: 100 }}>{/* 연한 살구색 바탕 — "부동산 마케팅을 함께 합니다" 칸과 같은 색 (2026-12-07 사장님) */}
      <section className="sv-sec" style={{ paddingTop: 88 }}>
        <h2 className="sv-h2">1~2인 부동산에 강력 추천합니다.</h2>
        <div className="sv-cases">
          {/* 사진 새로 (2026-11-26 사장님: 예전 사진이 촌스러움) — 보고서 뽑기 · SNS 올리기 · 유튜브 찍기, 카드 글과 맞춤 */}
          {[
            // 설명도 사진에 맞게 두 문장으로 (2026-11-26 사장님: 내용이 하다가 만 것 같다)
            { t: "사무실 · 상가 전문", d: "손님 브리핑 전에 AI 매물보고서를 바로 뽑으세요. 위치·실거래·투자 요약까지 한 장에 담겨, 출력해서 건네기만 하면 됩니다.", src: "/images/study/recommend_2026_office_report.jpg" },
            { t: "아파트 · 오피스텔 입점", d: "등록한 공실을 인스타그램·스레드·페이스북에 한 번에 올리세요. 공실홈페이지로 집주인 매물까지 직접 받습니다.", src: "/images/study/recommend_2026_apt_sns.jpg" },
            { t: "빌라 · 주택 · 건물", d: "공실 하나로 60초 쇼츠를 만들어 유튜브·인스타 릴스에 올리세요. 블로그 글까지 이어 써서 내 동네에 꾸준히 알릴 수 있습니다.", src: "/images/study/recommend_2026_villa_youtube.jpg" },
          ].map((c) => (
            // eslint-disable-next-line @next/next/no-img-element
            <div key={c.t} className="sv-case"><img src={c.src} alt={c.t} loading="lazy" style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 14, marginBottom: 16 }} /><div className="t">{c.t}</div><div className="d">{c.d}</div></div>
          ))}
        </div>
        {/* "공실뉴스부동산이 되시면" 상자는 뺌 (2026-12-07 사장님) */}
      </section>
      </div>

      {/* 만든 사람(대표 소개) 띠는 11-09 사장님 지시로 없앰 */}
      {/* 부동산회원 · 공실뉴스부동산 비교표는 11-09 사장님 지시로 없앰 */}

      {/* 금액안내 — 원페이지라 따로 떨어진 페이지 대신 여기 (2026-11-09 사장님) */}
      <div id="pricing" style={{ scrollMarginTop: 80 }}>
        <StudioPriceTable noMarquee simple />
      </div>

      </>}
      {/* 마지막 신청 띠 (2026-12-07 사장님: 참고안 newsrealty-final 의 진한 갈색 띠처럼) */}
      <div className={P === "homepage" ? "sv-cta bl" : P === "study" ? "sv-cta g" : "sv-cta"}>
        <section id="start" className="sv-sec" style={{ scrollMarginTop: 80 }}>
          <p className="k">START</p>
          {/* 공실홈페이지 세부 페이지만 다른 문구 (2026-12-08 사장님) */}
          {P === "homepage" ? (
            <h2 className="sv-h2">공실뉴스부동산이 되시면<br /><em>공실홈페이지를 무료로</em> 받을 수 있습니다.</h2>
          ) : (
            <h2 className="sv-h2">2027 공실뉴스부동산이 되시고,<br /><em>AI 부동산 마케팅 자동화</em> 함께 만듭니다.</h2>
          )}
          <p className="sub">나만의 고객과 채널을 만들고 싶은 부동산이라면 지금 시작하세요.</p>
          <div className="btns">
            <Link href="/newsrealty/pro-apply" className="b w">공실뉴스부동산 신청하기 →</Link>
            <a href={PRICE} className="b o">금액안내 보기</a>
          </div>
        </section>
      </div>
    </div>
  );
}
