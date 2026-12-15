import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { canUseHomepage } from '@/utils/planCheck';

/**
 * 닫힌 중개사 홈페이지에 무엇으로 답할 것인가.
 *
 * 결제가 끊긴 홈페이지를 404 로 답하면 검색엔진이 그 주소를 색인에서 지운다.
 * 나중에 다시 결제해도 검색 순위는 돌아오지 않는다. 503(일시적으로 쓸 수 없음)은
 * "지금은 아니지만 있던 자리다"라는 뜻이라 색인이 유지된다.
 *
 * 없는 주소(오타로 들어온 사람)는 그대로 404 로 둔다 — 그건 실제로 없는 페이지다.
 */
function pausedResponse() {
  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>일시적으로 중단된 페이지</title>
<style>
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
         background:#f6f8fa; color:#16202b; font-family:'Pretendard Variable',-apple-system,sans-serif;
         padding:24px; box-sizing:border-box; }
  .box { max-width:420px; text-align:center; background:#fff; border:1px solid #e8ecf0;
         border-radius:12px; padding:44px 26px; box-shadow:0 1px 3px rgba(16,24,40,.08); }
  h1 { margin:0 0 14px; font-size:21px; font-weight:800; letter-spacing:-0.5px; }
  p { margin:0 0 26px; font-size:15px; line-height:1.75; color:#6b7684; word-break:keep-all; }
  a { display:inline-block; padding:13px 24px; background:#16202b; color:#fff; border-radius:8px;
      font-size:15px; font-weight:800; text-decoration:none; }
</style>
</head>
<body>
  <div class="box">
    <h1>일시적으로 중단된 페이지입니다</h1>
    <p>이용이 잠시 중지되어 지금은 열 수 없습니다.<br>곧 다시 열릴 예정입니다.</p>
    <a href="https://gongsilnews.com">공실뉴스로 가기</a>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // 하루 뒤에 다시 와 보라고 알려준다
      'Retry-After': '86400',
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * 이 주소가 지금 열려 있는지 본다.
 *
 * 한 번의 조회로 홈페이지 설정과 주인의 요금제를 같이 읽는다. 판단 기준은
 * getHomepageSettingsBySubdomain 과 같아야 한다 — 다르면 미들웨어는 닫았는데
 * 페이지는 열리는 식으로 어긋난다.
 *
 * 조회가 실패하면 열린 것으로 본다. 잠깐의 장애 때문에 멀쩡한 홈페이지를
 * 전부 닫아버리는 쪽이 훨씬 나쁘다.
 */
async function isSitePaused(subdomain: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return false;

  try {
    const res = await fetch(
      `${url}/rest/v1/homepage_settings?subdomain=eq.${encodeURIComponent(subdomain)}` +
        `&select=is_active,owner_id,members(role,plan_type,plan_end_date,studio_end_date,can_homepage)`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: 'no-store',
      }
    );
    if (!res.ok) return false;

    const rows = (await res.json()) as any[];
    // 없는 주소는 여기서 판단하지 않는다. 그대로 넘겨 페이지가 404 화면을 그린다.
    if (!rows?.length) return false;

    const row = rows[0];
    if (row.is_active === false) return true;

    const m = row.members || {};
    // 페이지(getHomepageSettingsBySubdomain)와 같은 판정을 쓴다.
    // 두 곳이 어긋나면 미들웨어는 통과시키는데 페이지가 닫히는 일이 생긴다.
    // 물건접수홈페이지는 PRO 전용 (2026-11-04) — 무료 공실뉴스부동산은 닫힌다
    return !canUseHomepage(m, m.can_homepage);
  } catch {
    return false;
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - static image files (.png, .jpg, etc.)
     * - manual/ (회원 매뉴얼 정적 HTML. 휴대폰에서 /m 으로 바뀌면 404 가 난다)
     * - 영상·소리·글꼴·PDF 파일 (2026-12-08: 휴대폰에서 /studio-shots/*.mp4 가 /m/… 으로 바뀌어 404 → 공실뉴스부동산 안내 영상이 폰에서 안 나왔다)
     */
    '/((?!api|manual/|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|mp4|webm|mov|m4v|mp3|wav|ogg|m4a|woff|woff2|ttf|otf|pdf|ico)).*)',
  ],
};

/**
 * 가입 경로 — 링크 꼬리표(?ref= · utm_source · utm_campaign)를 달고 들어온 첫 방문만 30일 기억한다 (2026-11-09 사장님)
 *  가입을 마칠 때 completeMemberSignup 이 이 쿠키를 읽어 members.signup_ref · signup_landing 에 남긴다
 *  → 최고관리자 홈에서 "어느 글을 보고 가입했는지"
 */
function refFrom(request: NextRequest): string {
  const q = request.nextUrl.searchParams;
  const ref = (q.get('ref') || '').trim();
  const src = (q.get('utm_source') || '').trim();
  const camp = (q.get('utm_campaign') || '').trim();
  const v = ref || [src, camp].filter(Boolean).join('/');
  return v.slice(0, 100);
}
function keepSignupRef(request: NextRequest, res: NextResponse, refQuery?: string): NextResponse {
  try {
    const v = refQuery ?? refFrom(request);
    if (!v || request.cookies.get('gs_ref')) return res; // 첫 값만
    const landing = (request.nextUrl.pathname + request.nextUrl.search).slice(0, 300);
    res.cookies.set('gs_ref', JSON.stringify({ ref: v, landing }), { maxAge: 60 * 60 * 24 * 30, path: '/', sameSite: 'lax' });
  } catch {}
  return res;
}

export async function middleware(request: NextRequest) {
  const url = request.nextUrl;
  
  // Vercel 환경에서 넘어오는 호스트 헤더 읽기
  const hostname = request.headers.get('host') || '';

  // Vercel 환경 여부 (실제 도메인 gongsilnews.com 강제 적용 시 아래 값을 true로 변경하세요)
  // const isVercel = false; // 로컬 호스트(.localhost:3000) 테스트용
  const isVercel = true;  // 실제 주소(.gongsilnews.com) 적용 중
  // const isVercel = process.env.NODE_ENV === 'production' && process.env.VERCEL === '1';

  // 허용할 메인 도메인 및 로컬호스트 (테스트 환경)
  const currentHost = isVercel
      ? hostname.replace(`.gongsilnews.com`, '')
      : hostname.replace(`.localhost:3000`, '');


  // 메인 도메인 접속 (서브도메인이 없는 경우)
  // *.vercel.app 은 AI 개발실 미리보기 주소다. 중개사 홈페이지로 오인하면 "페이지를 찾을 수 없습니다"가 뜬다 (2026-10-01)
  if (
    hostname === 'localhost:3000' ||
    hostname === 'gongsilnews.com' ||
    hostname === 'www.gongsilnews.com' ||
    hostname.endsWith('.vercel.app') ||
    // 개발 중 PC 주소(예: 121.163.209.9:3000)로 휴대폰 테스트 앱이 붙을 때 — 회원 홈페이지로 오인해 "페이지를 찾을 수 없습니다"가 뜨던 것 (2026-11-19). 실제 사이트에는 해당 없음
    (process.env.NODE_ENV !== 'production' && /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(hostname))
  ) {
    // 로컬 개발: 홈페이지(/sites/{주소})가 다 뜨기 전에 메뉴를 누르면 링크 앞자리가 아직 없어 /contact 처럼 메인으로 와 404 (2026-12-01)
    //  → 바로 전 화면이 /sites/{주소} 였으면 그 홈페이지의 같은 페이지로 보낸다. 실제 사이트(서브도메인)는 앞자리가 "" 라 해당 없음
    if (process.env.NODE_ENV !== 'production') {
      const refPath = (() => { try { return new URL(request.headers.get('referer') || '').pathname; } catch { return ''; } })();
      const site = refPath.match(/^\/sites\/([^/]+)/)?.[1];
      if (site && /^\/(listings|news|intake|contact|network)(\/|$)/.test(url.pathname)) {
        const to = url.clone();
        to.pathname = `/sites/${site}${url.pathname}`;
        return NextResponse.redirect(to);
      }
    }

    // 모바일 기기 접속 여부 확인
    const userAgent = request.headers.get('user-agent') || '';
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);

    // 쿠키를 통한 PC 버전 강제 보기 옵션 확인 (옵션)
    const viewDesktop = request.cookies.get('view-desktop')?.value === 'true';

    // 이미 /m 경로이거나 관리자 페이지 등은 제외하고 Rewrite
    // 매물 상세(/gongsil/detail/…)도 폰이면 모바일 상세(/m/gongsil/detail/…)로 보여 준다.
    // 모바일 상세가 없던 때(2026-09-10) 넣은 예외가 남아, 페북·카톡으로 공유된 링크를
    // 폰에서 열면 620px PC 팝업 화면이 나왔다 (2026-10-04). 홈페이지 주소는 10-01 에 고침.
    if (
      isMobile &&
      !viewDesktop &&
      !url.pathname.startsWith('/m') &&
      !url.pathname.startsWith('/sites/') && // 로컬에서 휴대폰으로 회원 홈페이지 보기 (/sites/{주소}, 2026-12-01) — 홈페이지는 폰 화면을 스스로 그린다
      !url.pathname.startsWith('/auth') &&
      !url.pathname.startsWith('/oauth') && // AI 연결 허락 화면 (MCP, 2026-12-15) — 폰도 같은 화면
      !url.pathname.startsWith('/admin') &&
      !url.pathname.startsWith('/realty_admin') &&
      !url.pathname.startsWith('/user_admin') &&
      !url.pathname.startsWith('/com') &&
      !url.pathname.startsWith('/go/') && // 홈페이지로 넘겨주는 길 (카톡 공유, 2026-10-29)
      !url.pathname.startsWith('/s/') && // 앱에서 공유한 공실·기사 받는 화면 (2026-11-19) — /m 으로 바꾸지 않는다
      // 공실뉴스부동산 신청·기능 소개는 모바일 화면이 따로 없다 — PC 화면을 폰 너비로 그대로 (2026-11-11)
      !url.pathname.startsWith('/newsrealty/pro-apply') &&
      !url.pathname.startsWith('/newsrealty/feature/') &&
      !url.pathname.startsWith('/flyer')
    ) {
      const refQuery = refFrom(request); // 주소를 바꾸기 전에 읽는다
      url.pathname = `/m${url.pathname === '/' ? '' : url.pathname}`;
      return keepSignupRef(request, NextResponse.rewrite(url), refQuery);
    }

    return keepSignupRef(request, NextResponse.next());
  }

  // ---- [여기는 서브도메인 접속 환경입니다 (예: happy.gongsilnews.com)] ----
  // currentHost는 서브도메인이름이 됩니다. (예: "happy")
  
  // TODO: Supabase에 연결하여 currentHost로 가입된 부동산의 요금제 기간 및 활성상태 체크를 여기서 수행.
  // API Route Edge Function을 찌르거나 여기서 바로 Supabase 클라이언트 연결하여 expired 판단.
  
  // 현재 요금제 만료 로직은 개발 예정이므로, 일단 접속된 모든 서브도메인을 `/sites/` 라우트로 포워딩합니다.
  // 사람이 페이지를 여는 요청에서만 열림 여부를 확인한다. 이미지·데이터 요청까지
  // 매번 조회하면 한 번 들어올 때마다 쓸데없이 여러 번 물어보게 된다.
  const wantsHtml = (request.headers.get('accept') || '').includes('text/html');
  if (wantsHtml && (await isSitePaused(currentHost))) {
    return pausedResponse();
  }

  // 폰으로 매물 상세 링크(/gongsil/detail/…)를 열면 모바일 상세(/m/gongsil/detail/…)를 보여 준다.
  // 복사·공유되는 주소는 PC 팝업용이라, 카톡으로 받은 사람이 폰에서 620px 팝업 화면을 보게 되던 문제 (2026-10-01)
  if (url.pathname.startsWith('/gongsil/detail/')) {
    const userAgent = request.headers.get('user-agent') || '';
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
    const viewDesktop = request.cookies.get('view-desktop')?.value === 'true';
    if (isMobile && !viewDesktop) url.pathname = `/m${url.pathname}`;
  }

  // 공실네트워크 지도 틀(카카오 지도 HTML)은 공실뉴스와 같은 것을 그대로 쓴다 — /sites/… 로 보내면 404 (2026-12-02)
  //  같은 주소(서브도메인)에서 내려줘야 홈페이지 화면이 틀 안 지도를 직접 움직일 수 있다
  if (url.pathname === '/m/network/map/frame') return NextResponse.next();

  url.pathname = `/sites/${currentHost}${url.pathname}`;

  return NextResponse.rewrite(url);
}
