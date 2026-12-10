import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const configPath = path.join(root, 'dist/server/wrangler.json');
const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const databaseId = process.env.SDY_D1_DATABASE_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const password = process.env.ASSET_SHARED_PASSWORD;
if (!/^[a-f0-9]{32}$/i.test(accountId ?? ''))
  throw new Error('Set the CLOUDFLARE_ACCOUNT_ID repository variable.');
if (
  !/^[a-f0-9-]{36}$/i.test(databaseId ?? '') ||
  databaseId === '00000000-0000-4000-8000-000000000000'
)
  throw new Error('Set a dedicated SDY_D1_DATABASE_ID repository variable.');
if (!token) throw new Error('Set the CLOUDFLARE_API_TOKEN repository secret.');
if (!password || password.length < 8)
  throw new Error(
    'Set the ASSET_SHARED_PASSWORD repository secret (at least 8 characters).',
  );
if (config.name !== 'sdy-asset-manager')
  throw new Error('Unexpected Worker target.');
if (
  !config.d1_databases?.some(
    (db) => db.binding === 'DB' && db.database_id === databaseId,
  )
)
  throw new Error(
    'Build output is not connected to the configured shared database.',
  );
if (config.assets?.run_worker_first !== true)
  throw new Error('All static assets must pass through authentication.');
if (process.argv.includes('--check')) {
  console.log('Deployment configuration validated. No remote changes made.');
  process.exit(0);
}

const cli = path.join(root, 'node_modules/wrangler/bin/wrangler.js');
function wrangler(args, input) {
  const result = spawnSync(
    process.execPath,
    [cli, ...args, '--config', configPath],
    {
      cwd: root,
      env: {
        ...process.env,
        WRANGLER_SEND_METRICS: 'false',
        WRANGLER_WRITE_LOGS: 'false',
      },
      encoding: 'utf8',
      input,
      maxBuffer: 10 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error('Cloudflare command failed: ' + args[0]);
  return result.stdout;
}

// A missing runtime password fails closed while the new secret is applied.
const output = wrangler(['deploy']);
wrangler(
  ['secret', 'bulk'],
  JSON.stringify({ ASSET_SHARED_PASSWORD: password }),
);
const urls = output.match(/https:\/\/[a-z0-9.-]+\.workers\.dev\b/gi) ?? [];
const origin = urls.find((value) =>
  new URL(value).hostname.startsWith('sdy-asset-manager.'),
);
if (!origin)
  throw new Error(
    'Deployment output did not provide a production workers.dev URL.',
  );
let healthy = false;
for (let attempt = 0; attempt < 6; attempt++) {
  try {
    const denied = await fetch(origin + '/api/catalog', { redirect: 'manual' });
    if (denied.status !== 401 || denied.headers.has('www-authenticate'))
      throw new Error(
        'Unauthenticated API access must be denied without a browser login popup.',
      );
    const loginPage = await fetch(origin);
    if (!loginPage.ok || !(await loginPage.text()).includes('name="password"'))
      throw new Error('Password login page did not load.');
    const login = await fetch(origin + '/auth/login', {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: origin },
      body: new URLSearchParams({ password }),
    });
    const cookie = login.headers.get('set-cookie')?.split(';')[0];
    if (login.status !== 303 || !cookie)
      throw new Error('Password login failed.');
    const headers = { Cookie: cookie };
    const response = await fetch(origin + '/api/catalog', { headers });
    if (!response.ok) throw new Error('Authenticated catalog request failed.');
    const catalog = await response.json();
    if (
      !Array.isArray(catalog.categories) ||
      !Array.isArray(catalog.movements) ||
      !Array.isArray(catalog.vehicleRepairs) ||
      !Array.isArray(catalog.pcOverrides) ||
      !Array.isArray(catalog.registeredPcs) ||
      !Array.isArray(catalog.registeredVehicles)
    )
      throw new Error('Shared catalog response is incomplete.');
    const page = await fetch(origin, { headers });
    if (!page.ok) throw new Error('The application page did not load.');
    healthy = true;
    break;
  } catch (error) {
    if (attempt === 5) throw error;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}
if (!healthy) throw new Error('Deployment health check failed.');
console.log('Verified protected application and shared database: ' + origin);
if (process.env.GITHUB_STEP_SUMMARY) {
  await fs.appendFile(
    process.env.GITHUB_STEP_SUMMARY,
    [
      '## 자산관리 배포 완료',
      '',
      '[' + origin + '](' + origin + ')',
      '',
      '- 로그인 보호 확인',
      '- 공용 데이터베이스와 이동·수리 이력 API 확인',
      '',
    ].join('\n'),
  );
}
