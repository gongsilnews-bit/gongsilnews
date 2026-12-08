"use client";

// 서울벤처대학원대학교 강의 사진 줄 — 왼쪽에서 오른쪽으로 한 칸씩 끝없이 흐름 (2026-12-08 사장님: "좌에서 우로 한 칸씩", "많은 사진이 있는 것처럼")
// 맨 뒤 사진을 앞으로 옮겨 한 칸 왼쪽에 둔 뒤 0으로 미끄러뜨리는 방식이라 끝이 보이지 않는다.
import React from "react";

type Pic = [file: string, alt: string];

export default function SvuSlider({ pics, interval = 2200 }: { pics: Pic[]; interval?: number }) {
  const [list, setList] = React.useState(pics);
  const [shift, setShift] = React.useState(false);
  const hover = React.useRef(false);

  React.useEffect(() => {
    const t = setInterval(() => {
      if (hover.current || document.hidden) return;
      setList((l) => [l[l.length - 1], ...l.slice(0, -1)]);
      setShift(true);
    }, interval);
    return () => clearInterval(t);
  }, [interval]);

  React.useEffect(() => {
    if (!shift) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setShift(false)));
    return () => cancelAnimationFrame(r);
  }, [shift]);

  return (
    <div className="svu-sl" onMouseEnter={() => (hover.current = true)} onMouseLeave={() => (hover.current = false)}>
      <div className={shift ? "trk sh" : "trk"}>
        {list.map(([f, a]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f} src={`/images/study/svu/${f}.webp`} alt={a} loading="lazy" />
        ))}
      </div>
    </div>
  );
}
