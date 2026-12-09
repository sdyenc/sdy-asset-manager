import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizeSharedRequest } from '../lib/shared-auth.mjs';

const origin = 'https://assets.example.test';
const password = 'test-only-' + crypto.randomUUID();
const request = (path = '/', options) => new Request(origin + path, options);
async function login(actual = password, site = origin) {
  return authorizeSharedRequest(
    request('/auth/login', {
      method: 'POST',
      headers: { Origin: site },
      body: new URLSearchParams({ password: actual }),
    }),
    password,
  );
}

test('visitors get one password field without a native authentication challenge or catalog data', async () => {
  const response = await authorizeSharedRequest(request(), password);
  assert.equal(response.status, 200);
  assert.equal(response.headers.has('www-authenticate'), false);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const html = await response.text();
  assert.equal((html.match(/<input /g) ?? []).length, 1);
  assert.match(html, /type="password"/);
  assert.doesNotMatch(html, /SDY-P-|vehicleAssets|pcAssets/);
  const api = await authorizeSharedRequest(request('/api/catalog'), password);
  assert.equal(api.status, 401);
  assert.equal(api.headers.has('www-authenticate'), false);
  assert.equal(
    (
      await authorizeSharedRequest(request('/assets/catalog.js'), password)
    ).headers.get('content-type'),
    'text/html; charset=utf-8',
  );
});

test('correct password creates a protected cookie; a fresh request can open page and API', async () => {
  const response = await login();
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/');
  const session = response.headers.get('set-cookie');
  for (const flag of [
    '__Host-sdy_session=',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=604800',
  ])
    assert.ok(session.includes(flag));
  assert.ok(!session.includes(password));
  const cookie = session.split(';')[0];
  for (const path of ['/', '/api/catalog', '/assets/catalog.js']) {
    assert.equal(
      await authorizeSharedRequest(
        request(path, { headers: { Cookie: cookie } }),
        password,
      ),
      null,
    );
  }
  const updated = await authorizeSharedRequest(
    request('/api/catalog', {
      method: 'POST',
      headers: { Cookie: cookie, Origin: origin },
    }),
    password,
  );
  assert.equal(updated, null);
});

test('wrong password, legacy Basic credentials, tampered and expired sessions are rejected', async (context) => {
  assert.equal((await login('wrong-password')).status, 401);
  const basic = await authorizeSharedRequest(
    request('/api/catalog', {
      headers: { Authorization: 'Basic ' + btoa('sdy:' + password) },
    }),
    password,
  );
  assert.equal(basic.status, 401);
  const session = (await login()).headers.get('set-cookie').split(';')[0];
  const token = session.split('=')[1];
  const parts = token.split('.');
  parts[3] = (parts[3][0] === 'a' ? 'b' : 'a') + parts[3].slice(1);
  for (const cookie of [
    '__Host-sdy_session=' + parts.join('.'),
    '__Host-sdy_session=malformed',
  ]) {
    assert.equal(
      (
        await authorizeSharedRequest(
          request('/api/catalog', { headers: { Cookie: cookie } }),
          password,
        )
      ).status,
      401,
    );
  }
  assert.equal(
    (
      await authorizeSharedRequest(
        request('/api/catalog', { headers: { Cookie: session } }),
        'rotated-password',
      )
    ).status,
    401,
  );
  const future = Date.now() + 8 * 24 * 60 * 60 * 1000;
  context.mock.method(Date, 'now', () => future);
  assert.equal(
    (
      await authorizeSharedRequest(
        request('/api/catalog', { headers: { Cookie: session } }),
        password,
      )
    ).status,
    401,
  );
});

test('cross-site login and writes are denied; missing deployment password fails closed', async () => {
  assert.equal(
    (await login(password, 'https://other.example.test')).status,
    403,
  );
  const cookie = (await login()).headers.get('set-cookie').split(';')[0];
  for (const site of [undefined, 'https://other.example.test']) {
    const headers = { Cookie: cookie };
    if (site) headers.Origin = site;
    assert.equal(
      (
        await authorizeSharedRequest(
          request('/api/catalog', { method: 'POST', headers }),
          password,
        )
      ).status,
      403,
    );
  }
  assert.equal(
    (await authorizeSharedRequest(request(), undefined)).status,
    503,
  );
});
