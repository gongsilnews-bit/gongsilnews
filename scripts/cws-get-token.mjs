// 크롬 웹스토어 자동 등록용 갱신 토큰을 한 번 받아 .env.local 에 저장
//
//   1) .env.local 에 CWS_CLIENT_ID · CWS_CLIENT_SECRET 를 먼저 넣는다 (데스크톱 앱 OAuth 클라이언트)
//   2) node scripts/cws-get-token.mjs
//   3) 열리는 크롬 창에서 웹스토어 개발자 계정으로 로그인 · 허용
//   → CWS_REFRESH_TOKEN 이 .env.local 에 저절로 들어간다 (화면에 찍지 않음)

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = path.join(ROOT, '.env.local');
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';

function readEnv() {
  const env = {};
  if (!fs.existsSync(ENV_FILE)) return env;
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

function saveEnv(key, value) {
  let text = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
  const re = new RegExp(`^${key}=.*$`, 'm');
  if (re.test(text)) text = text.replace(re, `${key}=${value}`);
  else text = text.replace(/\s*$/, '') + `\n${key}=${value}\n`;
  fs.writeFileSync(ENV_FILE, text);
}

const env = readEnv();
const clientId = env.CWS_CLIENT_ID;
const clientSecret = env.CWS_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error('.env.local 에 CWS_CLIENT_ID 와 CWS_CLIENT_SECRET 를 먼저 넣으세요.');
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const code = url.searchParams.get('code');
  const err = url.searchParams.get('error');
  if (!code && !err) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  if (err) {
    res.end('<h2>허용하지 않았습니다. 창을 닫고 다시 실행하세요.</h2>');
    console.error(`허용 안 됨: ${err}`);
    setTimeout(() => process.exit(1), 300);
    return;
  }
  const redirectUri = `http://127.0.0.1:${server.address().port}`;
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirectUri, grant_type: 'authorization_code',
    }),
  });
  const j = await r.json();
  if (!j.refresh_token) {
    res.end('<h2>토큰을 받지 못했습니다. 터미널을 보세요.</h2>');
    console.error(`실패: ${j.error || r.status} ${j.error_description || ''}`);
    setTimeout(() => process.exit(1), 300);
    return;
  }
  saveEnv('CWS_REFRESH_TOKEN', j.refresh_token);
  res.end('<h2>완료했습니다. 이 창은 닫으셔도 됩니다.</h2>');
  console.log('CWS_REFRESH_TOKEN 을 .env.local 에 저장했습니다.');
  setTimeout(() => process.exit(0), 300);
});

server.listen(0, '127.0.0.1', () => {
  const redirectUri = `http://127.0.0.1:${server.address().port}`;
  const auth = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code',
    scope: SCOPE, access_type: 'offline', prompt: 'consent',
  });
  console.log('크롬 창에서 웹스토어 개발자 계정으로 로그인하고 [허용]을 누르세요.');
  console.log('창이 안 열리면 아래 주소를 크롬에 붙여 넣으세요:\n' + auth);
  exec(`start "" "${auth}"`, { shell: 'cmd.exe' });
});
