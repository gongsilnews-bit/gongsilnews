// 스마트스토어 "공실홈페이지 1년" 상세 그림 — 웹 /newsrealty/homepage 를 폭 860px 로 찍는다 (2026-12-08 사장님)
// 머리 메뉴·맨 아래 신청 띠·바닥글은 빼고(다른 상품 안내라서) 칸마다 1장씩 + 전체 1장
// 실행: node docs/smartstore-homepage/render.mjs [주소]  (기본 http://localhost:3000/newsrealty/homepage)
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, "out");
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const url = process.argv[2] || "http://localhost:3000/newsrealty/homepage";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 860, height: 1400 }, deviceScaleFactor: 2 });
await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
await page.evaluate(() => document.fonts.ready);
// 아래로 천천히 내려 지연 그림을 모두 불러온다
await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); });
await page.waitForTimeout(1500);
const ids = await page.evaluate(() => {
  document.querySelectorAll("header, footer, .sv-cta, nav").forEach((e) => e.remove());
  [...document.querySelectorAll("*")].forEach((e) => { const s = getComputedStyle(e); if (s.position === "fixed" || s.position === "sticky") e.remove(); });
  const root = document.querySelector(".sv-band.top")?.parentElement;
  const kids = [...(root?.children || [])].filter((e) => e.getBoundingClientRect().height > 40 && !["STYLE", "SCRIPT"].includes(e.tagName));
  kids.forEach((e, i) => e.setAttribute("data-shot", String(i + 1)));
  return kids.map((e, i) => `${i + 1}:${e.className}:${Math.round(e.getBoundingClientRect().height)}`);
});
console.log(ids.join("\n"));
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(out, "00_전체.png"), fullPage: true });
for (let i = 1; i <= ids.length; i++) await page.locator(`[data-shot="${i}"]`).screenshot({ path: path.join(out, `${String(i).padStart(2, "0")}.png`) });
await browser.close();
console.log("done →", out);
