// 공실뉴스 도우미(gongsilwriter30) 크롬 웹스토어 자동 등록
//
//   node scripts/publish-extension.mjs              zip 만들기 → 올리기 → 심사 제출
//   node scripts/publish-extension.mjs --upload-only  올리기까지만(심사 제출은 화면에서)
//   node scripts/publish-extension.mjs --zip-only     zip 만 만들기
//   node scripts/publish-extension.mjs --status       지금 스토어 상태 보기
//
// 열쇠는 .env.local 의 CWS_CLIENT_ID · CWS_CLIENT_SECRET · CWS_REFRESH_TOKEN
// (처음 한 번: docs/2026-12-03_extension_auto_publish.md, 토큰은 scripts/cws-get-token.mjs)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT_DIR = path.join(ROOT, 'chrome-extension', 'gongsilwriter30');
const OUT_DIR = path.join(ROOT, 'chrome-extension');
const ITEM_ID = 'opoimbbagnpmhlblgbpophbigakilofc';
const PUBLISHER_ID = 'e54b9568-a538-4db3-a135-120b580c0b80';

// zip 에 넣지 않는 것: 설명 문서·시험·개발용 스크립트
const SKIP_NAMES = new Set(['README.md', 'STORE_DESCRIPTION.md', '.DS_Store', 'Thumbs.db']);
const SKIP_DIRS = new Set(['tests', 'node_modules', '.git']);
const SKIP_EXT = new Set(['.mjs', '.zip', '.map']);

function loadEnv() {
  const file = path.join(ROOT, '.env.local');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function listFiles(dir, base = dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) out.push(...listFiles(full, base));
    } else if (!SKIP_NAMES.has(ent.name) && !SKIP_EXT.has(path.extname(ent.name))) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out.sort();
}

async function makeZip() {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
  const version = manifest.version;
  const files = listFiles(EXT_DIR);
  const zip = new JSZip();
  for (const rel of files) zip.file(rel, fs.readFileSync(path.join(EXT_DIR, rel)));
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });
  const out = path.join(OUT_DIR, `gongsilwriter30_v${version}.zip`);
  fs.writeFileSync(out, buf);
  console.log(`zip 만듦: ${path.relative(ROOT, out)} (버전 ${version}, 파일 ${files.length}개, ${Math.round(buf.length / 1024)}KB)`);
  return { out, buf, version };
}

async function getAccessToken() {
  const { CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN } = process.env;
  if (!CWS_CLIENT_ID || !CWS_CLIENT_SECRET || !CWS_REFRESH_TOKEN) {
    throw new Error('.env.local 에 CWS_CLIENT_ID · CWS_CLIENT_SECRET · CWS_REFRESH_TOKEN 이 없습니다. docs/2026-12-03_extension_auto_publish.md 를 보세요.');
  }
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: CWS_CLIENT_ID,
      client_secret: CWS_CLIENT_SECRET,
      refresh_token: CWS_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) {
    const hint = j.error === 'invalid_grant'
      ? ' (갱신 토큰이 만료됐습니다. node scripts/cws-get-token.mjs 를 다시 실행하세요. 구글 클라우드 OAuth 동의 화면이 "테스트" 상태면 7일마다 만료됩니다 → "프로덕션"으로 바꾸세요.)'
      : '';
    throw new Error(`구글 로그인 토큰 받기 실패: ${j.error || res.status} ${j.error_description || ''}${hint}`);
  }
  return j.access_token;
}

async function api(url, token, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'x-goog-api-version': '2', ...(init.headers || {}) },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { ok: res.ok, status: res.status, body };
}

// v2 를 먼저 쓰고, 안 되면(404) 예전 v1.1 로
const V2 = 'https://chromewebstore.googleapis.com';
const V2_ITEM = `publishers/${PUBLISHER_ID}/items/${ITEM_ID}`;
const V1 = 'https://www.googleapis.com';

async function upload(token, buf) {
  let r = await api(`${V2}/upload/v2/${V2_ITEM}:upload`, token, {
    method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: buf,
  });
  if (r.status === 404) {
    r = await api(`${V1}/upload/chromewebstore/v1.1/items/${ITEM_ID}?uploadType=media`, token, {
      method: 'PUT', headers: { 'Content-Type': 'application/zip' }, body: buf,
    });
  }
  return r;
}

async function submit(token) {
  let r = await api(`${V2}/v2/${V2_ITEM}:publish`, token, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  if (r.status === 404) {
    r = await api(`${V1}/chromewebstore/v1.1/items/${ITEM_ID}/publish`, token, {
      method: 'POST', headers: { 'Content-Length': '0' },
    });
  }
  return r;
}

async function status(token) {
  let r = await api(`${V2}/v2/${V2_ITEM}:fetchStatus`, token);
  if (r.status === 404) r = await api(`${V1}/chromewebstore/v1.1/items/${ITEM_ID}?projection=DRAFT`, token);
  return r;
}

function show(label, r) {
  console.log(`${label}: ${r.ok ? '성공' : `실패 (HTTP ${r.status})`}`);
  console.log(JSON.stringify(r.body, null, 2));
}

async function main() {
  loadEnv();
  const args = new Set(process.argv.slice(2));

  if (args.has('--status')) {
    show('스토어 상태', await status(await getAccessToken()));
    return;
  }

  const { buf, version } = await makeZip();
  if (args.has('--zip-only')) return;

  const token = await getAccessToken();
  const up = await upload(token, buf);
  show(`${version} 올리기`, up);
  const failed = !up.ok
    || up.body.uploadState === 'FAILURE' || up.body.uploadState === 'FAILED'
    || (Array.isArray(up.body.itemError) && up.body.itemError.length);
  if (failed) process.exit(1);

  if (args.has('--upload-only')) {
    console.log('올리기까지만 했습니다. 심사 제출은 개발자 대시보드에서 누르세요.');
    return;
  }

  const pub = await submit(token);
  show('심사 제출', pub);
  if (!pub.ok) process.exit(1);
  console.log('심사에 냈습니다. 통과하면 회원 크롬이 저절로 새 버전으로 바뀝니다.');
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
