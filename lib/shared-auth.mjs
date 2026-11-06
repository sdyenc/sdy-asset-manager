const encoder = new TextEncoder();

export async function authorizeSharedRequest(request, password) {
  // A missing deployment secret must never expose the bundled asset catalog.
  if (!password) return new Response('Site login is not configured.', { status: 503 });
  const header = request.headers.get('authorization') ?? '';
  let credentials = '';
  try {
    if (/^Basic /i.test(header)) credentials = atob(header.slice(6));
  } catch { /* Invalid credentials receive the same challenge. */ }
  const [actual, expected] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(credentials)),
    crypto.subtle.digest('SHA-256', encoder.encode(`sdy:${password}`)),
  ]);
  const left = new Uint8Array(actual);
  const right = new Uint8Array(expected);
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left[index] ^ right[index];
  if (difference !== 0) {
    return new Response('Sign in to SDY asset management.', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="SDY Asset Manager", charset="UTF-8"', 'Cache-Control': 'no-store' },
    });
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      request.headers.get('origin') !== new URL(request.url).origin) {
    return new Response('Requests must come from this site.', { status: 403 });
  }
  return null;
}
