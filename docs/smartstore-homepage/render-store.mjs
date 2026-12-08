// 스마트스토어 "공실홈페이지 1년" 상세 그림 (휴대폰용 새 디자인) — store/index.html 의 section 마다 한 장 (2026-12-08)
// 실행: node docs/smartstore-homepage/render-store.mjs  → store/out/01.jpg …
import { chromium } from "playwright";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "store");
const out = path.join(dir, "out"); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 860, height: 1200 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.join(dir, "index.html")).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const shots = await page.$$eval("[data-shot]", (e) => e.map((x) => x.dataset.shot));
for (const s of shots) await page.locator(`[data-shot="${s}"]`).screenshot({ path: path.join(out, `${s}.jpg`), type: "jpeg", quality: 90 });
await browser.close();
console.log("done", shots.join(","));
