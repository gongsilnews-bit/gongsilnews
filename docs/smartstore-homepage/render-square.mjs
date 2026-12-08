// 스마트스토어 "공실홈페이지 1년" 대표이미지 3장 — store/square.html → store/out/r1.jpg … (1200x1200) (2026-12-08)
import { chromium } from "playwright";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "store");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 1000 }, deviceScaleFactor: 1.2 });
await page.goto(pathToFileURL(path.join(dir, "square.html")).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
for (const s of ["r1", "r2", "r3"]) await page.locator(`[data-shot="${s}"]`).screenshot({ path: path.join(dir, "out", `${s}.jpg`), type: "jpeg", quality: 92 });
await browser.close();
console.log("done");
