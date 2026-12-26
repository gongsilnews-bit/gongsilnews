// 편집 번호표 갱신 — 전환·효과·말풍선·뉴스 … 새로 생긴 것에 끝 번호를 주고, 없어진 것은 off 로 남긴다 (번호는 절대 안 바뀐다)
//   node scripts/edit-codes.mjs          codes.json 과 studio/docs/edit-codes.md 갱신
//   node scripts/edit-codes.mjs --check  고칠 것이 있는지 보기만 (있으면 종료 코드 1)
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "src/components/admin/studio-video"), JSON_F = path.join(DIR, "codes.json"), MD = path.join(ROOT, "studio/docs/edit-codes.md");
const KINDS = [["T", "전환"], ["E", "효과"], ["B", "말풍선"], ["N", "뉴스 자막"], ["H", "소제목"], ["S", "스티커"], ["K", "글자 카드"], ["X", "텍스트 효과"], ["P", "텍스트 템플릿"], ["A", "애니메이션"], ["M", "사진 움직임"], ["F", "효과음"]];

const out = await build({ entryPoints: [path.join(DIR, "codesCatalog.ts")], bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic", alias: { "@": path.join(ROOT, "src") }, external: ["react", "react-dom", "react/jsx-runtime", "next", "next/*"], loader: { ".png": "empty", ".css": "empty" }, logLevel: "error" });
const mod = { exports: {} };
new Function("module", "exports", "require", out.outputFiles[0].text)(mod, mod.exports, createRequire(path.join(ROOT, "package.json")));
const rows = mod.exports.catalog();

const old = fs.existsSync(JSON_F) ? JSON.parse(fs.readFileSync(JSON_F, "utf8")).items : {};
const items = structuredClone(old), at = new Map(Object.entries(items).map(([c, v]) => [`${c[0]}|${v[0]}`, c]));
const last = Object.fromEntries(KINDS.map(([k]) => [k, Math.max(0, ...Object.keys(items).filter((c) => c[0] === k).map((c) => Number(c.slice(2))))]));
const added = [], live = new Set();
for (const r of rows) {
  if (!(r.kind in last)) throw new Error(`모르는 종류 ${r.kind}`);
  let c = at.get(`${r.kind}|${r.id}`);
  if (!c) { c = `${r.kind}-${String(++last[r.kind]).padStart(3, "0")}`; added.push(`${c} ${r.name}`); }
  items[c] = [r.id, r.name, r.group];
  live.add(c);
}
const gone = Object.keys(items).filter((c) => !live.has(c) && !items[c][3]);
for (const c of gone) items[c] = [...items[c].slice(0, 3), 1];

const order = KINDS.map((x) => x[0]), keys = Object.keys(items).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]) || Number(a.slice(2)) - Number(b.slice(2)));
const text = `{\n"kinds": ${JSON.stringify(KINDS)},\n"items": {\n${keys.map((c) => `${JSON.stringify(c)}: ${JSON.stringify(items[c])}`).join(",\n")}\n}\n}\n`;
const cell = (s) => String(s).replace(/\|/g, "\\|");
const md = `# 편집 번호표\n\n\`node scripts/edit-codes.mjs\` 가 만든다 — 손으로 고치지 않는다. 원본은 \`src/components/admin/studio-video/codes.json\`.\n\n- 한 번 준 번호는 바뀌지 않는다. 없앤 번호는 다시 쓰지 않는다.\n- 새 디자인을 넣거나 빼면 위 명령을 돌린다. 이미 있는 것의 id 를 바꾸면 새 번호가 되므로 바꾸지 않는다.\n\n${KINDS.map(([k, n]) => { const v = keys.filter((c) => c[0] === k && !items[c][3]); return `## ${k} ${n} (${v.length})\n\n| 번호 | 이름 | 분류 | id |\n|---|---|---|---|\n${v.map((c) => `| ${c} | ${cell(items[c][1])} | ${cell(items[c][2])} | \`${cell(items[c][0])}\` |`).join("\n")}\n`; }).join("\n")}`;
const same = (f, t) => fs.existsSync(f) && fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n") === t;
const dirty = !same(JSON_F, text) || !same(MD, md);
console.log(KINDS.map(([k, n]) => `${k} ${n} ${keys.filter((c) => c[0] === k && !items[c][3]).length}`).join(" · "), `| 모두 ${live.size}`);
console.log(`새 번호 ${added.length}개`, added.slice(0, 20).join(", "));
console.log(`없어진 것 ${gone.length}개`, gone.map((c) => `${c} ${items[c][1]}`).join(", "));
if (process.argv.includes("--check")) process.exit(dirty ? 1 : 0);
if (dirty) { fs.mkdirSync(path.dirname(MD), { recursive: true }); fs.writeFileSync(JSON_F, text); fs.writeFileSync(MD, md); }
