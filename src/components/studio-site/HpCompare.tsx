/**
 * 공실홈페이지 vs 일반 부동산 홈페이지 비교 (2026-12-08 사장님: 부기사 "솔루션 비교" 모양, "타사 홈페이지와 다른 점")
 * 다른 회사 이름은 쓰지 않고 "일반 부동산 홈페이지"로 — 남의 제품을 콕 집어 깎아내리지 않음.
 * 일반 홈페이지 칸은 "없음"으로 단정하지 않고 "따로 · 직접"처럼 흔한 경우로 적는다.
 */
const SAME = [
  { name: "PC · 모바일 홈페이지", sub: "컴퓨터와 휴대폰에서 모두 보기 좋게" },
  { name: "매물 등록 · 관리", sub: "내 매물 올리고 고치기" },
  { name: "손님 문의 받기", sub: "전화 · 문자 · 문의 남기기" },
];
const DIFF: { name: string; sub: string; ours: string; theirs: string }[] = [
  { name: "SNS 마케팅 자동화 연동", sub: "블로그 · 인스타그램 · 쇼츠", ours: "SNS 글 링크가 내 홈페이지로", theirs: "SNS는 따로 운영" },
  { name: "공동중개 매물", sub: "공실네트워크 · 임대인 물건", ours: "자동 업데이트", theirs: "내 매물만 직접 등록" },
  { name: "기사 · 칼럼", sub: "공실뉴스에 쓴 내 기사", ours: "홈페이지에 자동 게시", theirs: "직접 써서 올림" },
  { name: "시세 · 경매 · 분양 정보", sub: "아파트 · 오피스텔 · 빌라", ours: "전국 정보 자동 업데이트", theirs: "따로 찾아봐야 함" },
  { name: "집주인 물건 접수", sub: "휴대폰으로 매물 맡기기", ours: "모바일 접수 바로 연결", theirs: "전화로 받아 적기" },
  { name: "비용", sub: "제작 · 관리", ours: "공실뉴스부동산 회원 혜택", theirs: "제작비 · 관리비 별도" },
];

const CSS = `
.hpc{max-width:1120px;margin:0 auto;padding:0 24px 110px;text-align:left}
.hpc .k{font-size:15px;font-weight:800;color:#1d84e8;margin-bottom:14px}
.hpc .k::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#1d84e8;margin-right:8px;vertical-align:middle}
.hpc h2{font-size:clamp(24px,3.2cqw,36px);font-weight:900;letter-spacing:-.04em;color:#1f1714;margin:0 0 14px;line-height:1.3}
.hpc .sub{font-size:16.5px;color:#5b524d;margin:0 0 40px}
.hpc .tb{background:#fff;border:1px solid #e5e9f0;border-radius:24px;padding:20px;box-shadow:0 16px 40px rgba(15,23,42,.05);display:grid;grid-template-columns:1fr 240px 240px;column-gap:10px}
.hpc .hd0{padding:10px 8px 18px}
.hpc .hd0 b{display:block;font-size:21px;font-weight:900;color:#1f1714;letter-spacing:-.03em}
.hpc .hd0 span{display:block;font-size:13.5px;color:#7a828f;margin-top:4px}
.hpc .hd{border-radius:16px 16px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px 10px}
.hpc .hd small{font-size:12px;font-weight:700;opacity:.9}
.hpc .hd b{font-size:18px;font-weight:900;letter-spacing:-.03em;margin-top:2px}
.hpc .hd.us{background:linear-gradient(135deg,#1d84e8,#1570cf);color:#fff;position:relative}
.hpc .hd.us i{position:absolute;top:10px;right:10px;font-style:normal;font-size:11px;font-weight:800;background:#fff;color:#1d84e8;border-radius:999px;padding:2px 8px}
.hpc .hd.them{background:#eef1f5;color:#4b5563}
.hpc .grp{grid-column:1/-1;font-size:13px;font-weight:800;padding:18px 8px 6px}
.hpc .grp.same{color:#1d84e8}.hpc .grp.diff{color:#e11d48}
.hpc .r{display:contents}
.hpc .c0{display:flex;flex-direction:column;justify-content:center;padding:13px 8px;border-bottom:1px solid #f1f3f6}
.hpc .c0 b{font-size:15px;font-weight:800;color:#1f1714}
.hpc .c0 span{font-size:12.5px;color:#8a919c;margin-top:2px}
.hpc .c{display:flex;align-items:center;justify-content:center;text-align:center;padding:13px 10px;font-size:14px;border-bottom:1px solid #f1f3f6}
.hpc .c.us{background:#f0f7fe;color:#1570cf;font-weight:800}
.hpc .c.them{background:#fafbfc;color:#6b7280}
.hpc .c.us.ok::before,.hpc .c.them.ok::before{content:"✓";display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;font-size:11px;font-weight:900;margin-right:6px;color:#fff}
.hpc .c.us.ok::before{background:#1d84e8}.hpc .c.them.ok::before{background:#9ca3af}
.hpc .c.us.last,.hpc .c.them.last{border-radius:0 0 16px 16px;border-bottom:0}
.hpc .note{list-style:none;margin:22px 0 0;padding:0 6px}.hpc .note li{position:relative;padding-left:12px;font-size:13px;line-height:1.8;color:#8a919c;word-break:keep-all}.hpc .note li::before{content:"*";position:absolute;left:0;top:0}
@container (max-width:860px){.hpc{padding:0 16px 72px}.hpc .sub{font-size:15px;margin-bottom:24px}.hpc .tb{grid-template-columns:1fr 96px 96px;padding:12px;column-gap:6px}.hpc .hd0 b{font-size:16px}.hpc .hd b{font-size:13.5px}.hpc .hd small,.hpc .hd.us i{display:none}.hpc .c0 b{font-size:13px}.hpc .c0 span{display:none}.hpc .c{font-size:11.5px;padding:10px 4px}}
`;

export default function HpCompare() {
  return (
    <section className="hpc">
      <style>{CSS}</style>
      <div className="k">홈페이지 비교</div>
      <h2>공실홈페이지, 무엇이 다른가요?</h2>
      <p className="sub">기본 홈페이지 기능은 같고, 마케팅 자동화와 공실뉴스 연동이 다릅니다.</p>
      <div className="tb">
        <div className="hd0"><b>한눈에 비교해 보세요</b><span>공통점과 다른 점</span></div>
        <div className="hd us"><i>지금 보는 것</i><small>AI 마케팅 자동화</small><b>공실홈페이지</b></div>
        <div className="hd them"><small>일반적인 경우</small><b>일반 부동산 홈페이지</b></div>

        <div className="grp same">공통 기능</div>
        {SAME.map((x) => (
          <div className="r" key={x.name}>
            <div className="c0"><b>{x.name}</b><span>{x.sub}</span></div>
            <div className="c us ok">제공</div>
            <div className="c them ok">제공</div>
          </div>
        ))}

        <div className="grp diff">이 부분이 달라요</div>
        {DIFF.map((x, i) => (
          <div className="r" key={x.name}>
            <div className="c0"><b>{x.name}</b><span>{x.sub}</span></div>
            <div className={"c us" + (i === DIFF.length - 1 ? " last" : "")}>{x.ours}</div>
            <div className={"c them" + (i === DIFF.length - 1 ? " last" : "")}>{x.theirs}</div>
          </div>
        ))}
      </div>
      {/* 2026-12-08 사장님: 자주 묻는 질문이 길어서 서버 · 도메인 · 카카오지도 · 맞춤 제작 안내를 표 아래 회색 작은 글씨로 옮김 */}
      <ul className="note">
        <li>공실홈페이지는 공실뉴스 서버에서 운영되며, 서버(호스팅)를 따로 제공하지 않습니다. 서버 사용량에는 제한이 있을 수 있습니다.</li>
        <li>회원 혜택으로 제공되어 홈페이지 매물 등록 수에는 제한이 있을 수 있습니다.</li>
        <li>가지고 계신 도메인을 등록할 수 있으며, 도메인을 구입한 곳에서 내 공실홈페이지 주소로 포워딩 설정을 직접 해 주셔야 합니다.</li>
        <li>매물 위치 지도는 카카오지도로 보여 드리며, 카카오 개발자 사이트에서 지도 API 키를 직접 발급받아 설정에 넣어 주셔야 합니다.</li>
        <li>개별 맞춤 제작(커스터마이징)은 하지 않으며, 준비된 틀 안에서 로고 · 색상 · 사진 · 영상을 골라 꾸미는 방식입니다.</li>
      </ul>
    </section>
  );
}
