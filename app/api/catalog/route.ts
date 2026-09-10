import { env } from 'cloudflare:workers';

export const runtime = 'edge';

async function ensureSchema() {
  const db = env.DB;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL DEFAULT 'custom',
      color TEXT NOT NULL DEFAULT 'emerald',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL,
      management_no TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      specification TEXT,
      purchase_date TEXT,
      purchase_price INTEGER,
      current_location TEXT,
      manager TEXT,
      status TEXT NOT NULL DEFAULT '보관 중',
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS asset_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_ref TEXT NOT NULL,
      location TEXT NOT NULL,
      start_date TEXT,
      end_date TEXT,
      note TEXT,
      created_at TEXT NOT NULL
    )`),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_assets_category_id ON assets(category_id)',
    ),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_assets_current_location ON assets(current_location)',
    ),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_asset_movements_asset_ref ON asset_movements(asset_ref)',
    ),
  ]);
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        "INSERT OR IGNORE INTO categories (id, name, kind, color, created_at) VALUES ('pc', 'PC', 'pc', 'emerald', ?)",
      )
      .bind(now),
    db
      .prepare(
        "INSERT OR IGNORE INTO categories (id, name, kind, color, created_at) VALUES ('container', '컨테이너', 'container', 'blue', ?)",
      )
      .bind(now),
    db
      .prepare(
        "INSERT OR IGNORE INTO categories (id, name, kind, color, created_at) VALUES ('vehicle', '차량', 'vehicle', 'amber', ?)",
      )
      .bind(now),
  ]);
}

export async function GET() {
  try {
    await ensureSchema();
    const db = env.DB;
    const [categoryResult, assetResult, movementResult] = await db.batch([
      db.prepare(
        "SELECT id, name, kind, color, created_at AS createdAt FROM categories ORDER BY CASE id WHEN 'pc' THEN 0 WHEN 'container' THEN 1 WHEN 'vehicle' THEN 2 ELSE 3 END, created_at ASC",
      ),
      db.prepare(
        'SELECT id, category_id AS categoryId, management_no AS managementNo, name, specification, purchase_date AS purchaseDate, purchase_price AS purchasePrice, current_location AS currentLocation, manager, status, note, created_at AS createdAt, updated_at AS updatedAt FROM assets ORDER BY created_at DESC',
      ),
      db.prepare(
        'SELECT id, asset_ref AS assetRef, location, start_date AS startDate, end_date AS endDate, note, created_at AS createdAt FROM asset_movements ORDER BY COALESCE(start_date, created_at) DESC, id DESC',
      ),
    ]);
    return Response.json({
      categories: categoryResult.results,
      assets: assetResult.results,
      movements: movementResult.results,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : '데이터를 불러오지 못했습니다.',
      },
      { status: 500 },
    );
  }
}

function clean(value: unknown, max = 160) {
  return String(value ?? '')
    .trim()
    .slice(0, max);
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = (await request.json()) as Record<string, unknown>;
    const action = clean(body.action, 30);
    const db = env.DB;
    const now = new Date().toISOString();

    if (action === 'category') {
      const name = clean(body.name, 40);
      if (!name)
        return Response.json(
          { error: '카테고리명을 입력해 주세요.' },
          { status: 400 },
        );
      const id = `category-${crypto.randomUUID()}`;
      await db
        .prepare(
          'INSERT INTO categories (id, name, kind, color, created_at) VALUES (?, ?, ?, ?, ?)',
        )
        .bind(id, name, 'custom', clean(body.color, 20) || 'violet', now)
        .run();
      return Response.json({ ok: true, id });
    }

    if (action === 'asset') {
      const categoryId = clean(body.categoryId, 80);
      const managementNo = clean(body.managementNo, 60);
      const name = clean(body.name, 100);
      if (!categoryId || !managementNo || !name)
        return Response.json(
          { error: '카테고리, 관리번호, 자산명은 필수입니다.' },
          { status: 400 },
        );
      const id = crypto.randomUUID();
      await db
        .prepare(`INSERT INTO assets (id, category_id, management_no, name, specification, purchase_date, purchase_price, current_location, manager, status, note, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          id,
          categoryId,
          managementNo,
          name,
          clean(body.specification, 200),
          clean(body.purchaseDate, 20) || null,
          Number(body.purchasePrice) || null,
          clean(body.currentLocation, 120),
          clean(body.manager, 80),
          clean(body.status, 30) || '보관 중',
          clean(body.note, 500),
          now,
          now,
        )
        .run();
      return Response.json({ ok: true, id });
    }

    if (action === 'movement') {
      const assetRef = clean(body.assetRef, 80);
      const location = clean(body.location, 120);
      const startDate = clean(body.startDate, 20);
      if (!assetRef || !location || !startDate)
        return Response.json(
          { error: '관리번호, 이동 위치, 이동일은 필수입니다.' },
          { status: 400 },
        );
      await db.batch([
        db
          .prepare(
            'INSERT INTO asset_movements (asset_ref, location, start_date, end_date, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .bind(
            assetRef,
            location,
            startDate,
            clean(body.endDate, 20) || null,
            clean(body.note, 500),
            now,
          ),
        db
          .prepare(
            'UPDATE assets SET current_location = ?, updated_at = ? WHERE management_no = ?',
          )
          .bind(location, now, assetRef),
      ]);
      return Response.json({ ok: true });
    }

    return Response.json(
      { error: '지원하지 않는 작업입니다.' },
      { status: 400 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '저장하지 못했습니다.';
    return Response.json(
      {
        error: message.includes('UNIQUE')
          ? '이미 사용 중인 이름 또는 관리번호입니다.'
          : message,
      },
      { status: 500 },
    );
  }
}
