const encoder = new TextEncoder();
const SESSION_COOKIE = '__Host-sdy_session';
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const SECURITY_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

function loginPage(error = '', status = 200) {
  return new Response(
    `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>SDY 자산관리 · 로그인</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f6fb;color:#182638;font-family:"Malgun Gothic",system-ui,sans-serif;min-height:100svh;display:grid;place-items:center;padding:24px}
main{width:100%;max-width:408px;background:white;border:1px solid #e1e8f0;border-radius:24px;padding:40px 32px;box-shadow:0 20px 70px #24446b0d}
.mark{display:grid;place-items:center;width:52px;height:52px;margin:0 auto 22px;border-radius:16px;background:#eaf1fc;color:#2460b6;font-size:17px;font-weight:800;letter-spacing:-1px}
h1{margin:0;text-align:center;font-size:25px;letter-spacing:-1px}p{margin:10px 0 28px;text-align:center;color:#68788b;font-size:14px;line-height:1.7}
label{display:block;font-size:13px;font-weight:700;margin-bottom:9px}input,button{width:100%;font:inherit;border-radius:11px;min-height:50px}input{border:1px solid #ced8e5;padding:12px 14px;outline:none;background:#fff}input:focus{border-color:#2460b6;box-shadow:0 0 0 3px #2460b61c}button{margin-top:16px;border:0;background:#245db3;color:white;font-weight:700;cursor:pointer}button:hover{background:#1d4f9c}button:focus-visible{outline:3px solid #9dbce9;outline-offset:3px}.error{color:#b42318;text-align:left;margin:12px 0 0;font-size:13px}
@media(max-width:440px){main{padding:32px 24px}}
</style></head><body><main><div class="mark" aria-hidden="true">SDY</div><h1>자산관리</h1><p>비밀번호를 입력해 시작하세요.</p>
<form method="post" action="/auth/login"><label for="password">비밀번호</label><input id="password" name="password" type="password" autocomplete="current-password" placeholder="비밀번호 입력" maxlength="256" required autofocus${error ? ' aria-invalid="true" aria-describedby="login-error"' : ''}>
${error ? `<p id="login-error" class="error" role="alert">${error}</p>` : ''}<button type="submit">로그인</button></form></main></body></html>`,
    {
      status,
      headers: {
        ...SECURITY_HEADERS,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      },
    },
  );
}

async function passwordsMatch(actual, expected) {
  const values = await Promise.all(
    [actual, expected].map((value) =>
      crypto.subtle.digest('SHA-256', encoder.encode(value)),
    ),
  );
  const left = new Uint8Array(values[0]);
  const right = new Uint8Array(values[1]);
  let difference = 0;
  for (let index = 0; index < left.length; index++)
    difference |= left[index] ^ right[index];
  return difference === 0;
}

function sessionKey(password) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

async function createSession(password) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const value = `v1.${expires}.${crypto.randomUUID()}`;
  const signature = await crypto.subtle.sign(
    'HMAC',
    await sessionKey(password),
    encoder.encode(value),
  );
  return `${value}.${base64url(signature)}`;
}

async function validSession(request, password) {
  const cookie = (request.headers.get('cookie') ?? '')
    .split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(SESSION_COOKIE + '='));
  const token = cookie?.slice(SESSION_COOKIE.length + 1) ?? '';
  const match = /^(v1\.(\d{10})\.[a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/.exec(
    token,
  );
  if (!match) return false;
  const now = Math.floor(Date.now() / 1000);
  const expires = Number(match[2]);
  if (expires <= now || expires > now + SESSION_SECONDS) return false;
  try {
    const signature = Uint8Array.from(
      atob(match[3].replaceAll('-', '+').replaceAll('_', '/') + '='),
      (value) => value.charCodeAt(0),
    );
    return await crypto.subtle.verify(
      'HMAC',
      await sessionKey(password),
      signature,
      encoder.encode(match[1]),
    );
  } catch {
    return false;
  }
}

export async function authorizeSharedRequest(request, password) {
  // A missing deployment secret must never expose the bundled asset catalog.
  if (!password)
    return new Response('로그인 설정을 확인해 주세요.', {
      status: 503,
      headers: SECURITY_HEADERS,
    });
  const url = new URL(request.url);
  const isRead = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  if (!isRead && request.headers.get('origin') !== url.origin) {
    return new Response('이 사이트에서 요청해 주세요.', {
      status: 403,
      headers: SECURITY_HEADERS,
    });
  }
  if (url.pathname === '/auth/login' && request.method === 'POST') {
    if (
      !request.headers
        .get('content-type')
        ?.startsWith('application/x-www-form-urlencoded') ||
      Number(request.headers.get('content-length') ?? 0) > 4096
    ) {
      return loginPage('비밀번호를 다시 입력해 주세요.', 400);
    }
    const body = await request.text();
    if (body.length > 4096)
      return loginPage('비밀번호를 다시 입력해 주세요.', 400);
    const actual = new URLSearchParams(body).get('password') ?? '';
    if (
      !actual ||
      actual.length > 256 ||
      !(await passwordsMatch(actual, password))
    ) {
      return loginPage('비밀번호가 올바르지 않습니다.', 401);
    }
    return new Response(null, {
      status: 303,
      headers: {
        ...SECURITY_HEADERS,
        Location: '/',
        'Set-Cookie': `${SESSION_COOKIE}=${await createSession(password)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`,
      },
    });
  }
  if (await validSession(request, password)) {
    if (url.pathname === '/auth/login')
      return new Response(null, {
        status: 303,
        headers: { ...SECURITY_HEADERS, Location: '/' },
      });
    return null;
  }
  if (url.pathname.startsWith('/api/')) {
    return Response.json(
      { error: '비밀번호를 입력해 로그인해 주세요.' },
      { status: 401, headers: SECURITY_HEADERS },
    );
  }
  if (['GET', 'HEAD'].includes(request.method)) return loginPage();
  return new Response('로그인이 필요합니다.', {
    status: 401,
    headers: SECURITY_HEADERS,
  });
}
