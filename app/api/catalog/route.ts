import { env } from 'cloudflare:workers';
import { isValidVehicleDate } from '@/lib/vehicle-records';
import vehicleAssets from '@/lib/vehicle-assets.json';
import pcAssets from '@/lib/pc-assets.json';
import { cleanPcInfo } from '@/lib/pc-records';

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
    db.prepare(`CREATE TABLE IF NOT EXISTS vehicle_overrides (
      source_registration_no TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS pc_overrides (
      source_id TEXT PRIMARY KEY,
      management_no TEXT NOT NULL UNIQUE,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS registered_assets (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK(kind IN ('pc', 'vehicle')),
      management_no TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(kind, management_no)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS vehicle_repairs (
      id TEXT PRIMARY KEY,
      asset_ref TEXT NOT NULL,
      repair_date TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(asset_ref, repair_date, description)
    )`),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_vehicle_repairs_asset_ref ON vehicle_repairs(asset_ref)',
    ),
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
    const [
      categoryResult,
      assetResult,
      movementResult,
      vehicleOverrideResult,
      repairResult,
      pcOverrideResult,
      registeredResult,
    ] = await db.batch<Record<string, unknown>>([
      db.prepare(
        "SELECT id, name, kind, color, created_at AS createdAt FROM categories ORDER BY CASE id WHEN 'pc' THEN 0 WHEN 'container' THEN 1 WHEN 'vehicle' THEN 2 ELSE 3 END, created_at ASC",
      ),
      db.prepare(
        'SELECT id, category_id AS categoryId, management_no AS managementNo, name, specification, purchase_date AS purchaseDate, purchase_price AS purchasePrice, current_location AS currentLocation, manager, status, note, created_at AS createdAt, updated_at AS updatedAt FROM assets ORDER BY created_at DESC',
      ),
      db.prepare(
        'SELECT id, asset_ref AS assetRef, location, start_date AS startDate, end_date AS endDate, note, created_at AS createdAt FROM asset_movements ORDER BY COALESCE(start_date, created_at) DESC, id DESC',
      ),
      db.prepare(
        'SELECT source_registration_no AS sourceRegistrationNo, data_json AS dataJson, updated_at AS updatedAt FROM vehicle_overrides ORDER BY updated_at DESC',
      ),
      db.prepare(
        'SELECT id, asset_ref AS assetRef, repair_date AS repairDate, description, created_at AS createdAt FROM vehicle_repairs ORDER BY repair_date DESC, created_at DESC',
      ),
      db.prepare(
        'SELECT source_id AS sourceId, data_json AS dataJson, updated_at AS updatedAt FROM pc_overrides ORDER BY updated_at DESC',
      ),
      db.prepare(
        'SELECT id, kind, data_json AS dataJson FROM registered_assets ORDER BY created_at DESC, id DESC',
      ),
    ]);
    const vehicleOverrides = vehicleOverrideResult.results.map((row) => ({
      sourceRegistrationNo: String(row.sourceRegistrationNo),
      data: JSON.parse(String(row.dataJson)),
      updatedAt: String(row.updatedAt),
    }));
    return Response.json({
      categories: categoryResult.results,
      assets: assetResult.results,
      movements: movementResult.results,
      vehicleOverrides,
      vehicleRepairs: repairResult.results,
      pcOverrides: pcOverrideResult.results.map((row) => ({
        sourceId: String(row.sourceId),
        data: JSON.parse(String(row.dataJson)),
        updatedAt: String(row.updatedAt),
      })),
      registeredPcs: registeredResult.results
        .filter((row) => row.kind === 'pc')
        .map((row) => JSON.parse(String(row.dataJson))),
      registeredVehicles: registeredResult.results
        .filter((row) => row.kind === 'vehicle')
        .map((row) => ({
          ...JSON.parse(String(row.dataJson)),
          sourceRegistrationNo: String(row.id),
        })),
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
  return (
    typeof value === 'string' || typeof value === 'number' ? String(value) : ''
  )
    .trim()
    .slice(0, max);
}

function numberOrNull(value: unknown) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function cleanVehicle(value: unknown) {
  const vehicle = (value && typeof value === 'object' ? value : {}) as Record<
    string,
    unknown
  >;
  const status =
    clean(vehicle.status, 30) === '처분·이전' ? '처분·이전' : '운영 중';
  return {
    registrationNo: clean(vehicle.registrationNo, 20),
    user: clean(vehicle.user, 120),
    completionDate: clean(vehicle.completionDate, 40),
    vehicleType: clean(vehicle.vehicleType, 200),
    inspectionDate: clean(vehicle.inspectionDate, 20) || null,
    inspectionExpiry: clean(vehicle.inspectionExpiry, 20) || null,
    useStartDate: clean(vehicle.useStartDate, 20) || null,
    useStartText: clean(vehicle.useStartText, 240),
    purchasePrice: numberOrNull(vehicle.purchasePrice),
    insuranceStart: clean(vehicle.insuranceStart, 20) || null,
    insuranceEnd: clean(vehicle.insuranceEnd, 20) || null,
    insurer: clean(vehicle.insurer, 80),
    emergencyCoverage: clean(vehicle.emergencyCoverage, 40),
    emergencyPhone: clean(vehicle.emergencyPhone, 40),
    driverScope: clean(vehicle.driverScope, 160),
    transmission: clean(vehicle.transmission, 40),
    vehicleValueManwon: numberOrNull(vehicle.vehicleValueManwon),
    insurancePremium: numberOrNull(vehicle.insurancePremium),
    note: clean(vehicle.note, 4000),
    repairHistory: clean(vehicle.repairHistory, 6000),
    modelYear: clean(vehicle.modelYear, 10),
    equipment: clean(vehicle.equipment, 500),
    status,
    statusLabel: clean(vehicle.statusLabel, 80) || status,
  };
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = (await request.json()) as Record<string, unknown>;
    const action = clean(body.action, 30);
    const db = env.DB;
    const now = new Date().toISOString();

    const registered = async (kind: 'pc' | 'vehicle') => {
      const result = await db
        .prepare(
          'SELECT id, management_no AS managementNo, data_json AS dataJson FROM registered_assets WHERE kind = ?',
        )
        .bind(kind)
        .all<{ id: string; managementNo: string; dataJson: string }>();
      return result.results.map((row) => ({
        ...row,
        data: JSON.parse(row.dataJson) as Record<string, unknown>,
      }));
    };
    const pcSources = async () => [
      ...pcAssets.map((asset) => ({
        id: asset.id,
        managementNo: asset.managementNo ?? asset.id,
        location: asset.location,
      })),
      ...(await registered('pc')).map((asset) => ({
        id: asset.id,
        managementNo: asset.managementNo,
        location: clean(asset.data.location, 120),
      })),
    ];
    const vehicleNumbers = async () => {
      const overrides = await db
        .prepare(
          'SELECT source_registration_no AS sourceId, data_json AS dataJson FROM vehicle_overrides',
        )
        .all<{ sourceId: string; dataJson: string }>();
      const numbers = new Map(
        overrides.results.map((row) => [
          row.sourceId,
          clean(
            (JSON.parse(row.dataJson) as Record<string, unknown>)
              .registrationNo,
            20,
          ),
        ]),
      );
      return [
        ...vehicleAssets.map((asset) => ({
          id: asset.registrationNo,
          number: numbers.get(asset.registrationNo) ?? asset.registrationNo,
        })),
        ...(await registered('vehicle')).map((asset) => ({
          id: asset.id,
          number: numbers.get(asset.id) ?? asset.managementNo,
        })),
      ];
    };

    if (action === 'pcCreate') {
      const pc = cleanPcInfo(body.pc);
      const location = clean(body.location, 120);
      const placementDate = clean(body.placementDate, 20);
      if (
        !pc.managementNo ||
        !['PC', '데스크탑', '노트북'].includes(pc.type) ||
        !location
      ) {
        return Response.json(
          { error: '관리번호, 장비 구분과 현재 위치는 필수입니다.' },
          { status: 400 },
        );
      }
      if (
        (pc.purchaseDate && !isValidVehicleDate(pc.purchaseDate)) ||
        (placementDate && !isValidVehicleDate(placementDate))
      ) {
        return Response.json(
          { error: '구매일과 최초 배치일을 올바르게 입력해 주세요.' },
          { status: 400 },
        );
      }
      const overrides = await db
        .prepare(
          'SELECT source_id AS sourceId, management_no AS managementNo FROM pc_overrides',
        )
        .all<{ sourceId: string; managementNo: string }>();
      const numbers = new Map(
        overrides.results.map((row) => [row.sourceId, row.managementNo]),
      );
      if (
        (await pcSources()).some(
          (asset) =>
            (numbers.get(asset.id) ?? asset.managementNo) === pc.managementNo,
        )
      ) {
        return Response.json(
          { error: '이미 사용 중인 PC 관리번호입니다.' },
          { status: 409 },
        );
      }
      const id = 'pc-' + crypto.randomUUID();
      const data = {
        ...pc,
        id,
        location,
        inDate: placementDate || null,
        outDate: null,
        flags: [],
        history: [
          {
            location,
            user: pc.user,
            inDate: placementDate || null,
            outDate: null,
            note: '자산 신규 등록',
            kind: '신규 등록',
            source: '프로그램 등록',
          },
        ],
      };
      await db.batch([
        db
          .prepare(
            'INSERT INTO registered_assets (id, kind, management_no, data_json, created_at) VALUES (?, ?, ?, ?, ?)',
          )
          .bind(id, 'pc', pc.managementNo, JSON.stringify(data), now),
        db
          .prepare(
            'INSERT INTO pc_overrides (source_id, management_no, data_json, updated_at) VALUES (?, ?, ?, ?)',
          )
          .bind(id, pc.managementNo, JSON.stringify(pc), now),
      ]);
      return Response.json(
        { ok: true, sourceId: id, managementNo: pc.managementNo },
        { status: 201 },
      );
    }

    if (action === 'vehicleCreate') {
      const vehicle = cleanVehicle(body.vehicle);
      const placementDate = clean(body.placementDate, 20);
      if (!vehicle.registrationNo || !vehicle.vehicleType) {
        return Response.json(
          { error: '차량번호와 차량 종류는 필수입니다.' },
          { status: 400 },
        );
      }
      const dates = [
        vehicle.useStartDate,
        vehicle.inspectionDate,
        vehicle.inspectionExpiry,
        vehicle.insuranceStart,
        vehicle.insuranceEnd,
        placementDate,
      ];
      if (
        dates.some((date) => date && !isValidVehicleDate(date)) ||
        (placementDate && !vehicle.user)
      ) {
        return Response.json(
          {
            error:
              '날짜를 올바르게 입력해 주세요. 최초 배치일을 입력할 때는 사용자·기본 위치도 필요합니다.',
          },
          { status: 400 },
        );
      }
      if (
        (await vehicleNumbers()).some(
          (asset) => asset.number === vehicle.registrationNo,
        )
      ) {
        return Response.json(
          { error: '이미 등록된 차량번호입니다.' },
          { status: 409 },
        );
      }
      const id = 'vehicle-' + crypto.randomUUID();
      const statements = [
        db
          .prepare(
            'INSERT INTO registered_assets (id, kind, management_no, data_json, created_at) VALUES (?, ?, ?, ?, ?)',
          )
          .bind(
            id,
            'vehicle',
            vehicle.registrationNo,
            JSON.stringify({
              ...vehicle,
              sourceRegistrationNo: id,
              inspectionPeriod: '',
            }),
            now,
          ),
      ];
      if (placementDate)
        statements.push(
          db
            .prepare(
              'INSERT INTO asset_movements (asset_ref, location, start_date, note, created_at) VALUES (?, ?, ?, ?, ?)',
            )
            .bind(
              vehicle.registrationNo,
              vehicle.user,
              placementDate,
              '차량 신규 등록 · 최초 배치',
              now,
            ),
        );
      await db.batch(statements);
      return Response.json(
        {
          ok: true,
          sourceRegistrationNo: id,
          registrationNo: vehicle.registrationNo,
        },
        { status: 201 },
      );
    }

    if (action === 'pc') {
      const sourceId = clean(body.sourceId, 80);
      const sources = await pcSources();
      const original = sources.find((asset) => asset.id === sourceId);
      const pc = cleanPcInfo(body.pc);
      const location = clean(body.location, 120);
      const locationDate = clean(body.locationDate, 20);
      if (
        !original ||
        !pc.managementNo ||
        !['PC', '데스크탑', '노트북'].includes(pc.type) ||
        !location
      ) {
        return Response.json(
          { error: 'PC, 관리번호, 장비 구분과 현재 위치를 확인해 주세요.' },
          { status: 400 },
        );
      }
      if (pc.purchaseDate && !isValidVehicleDate(pc.purchaseDate)) {
        return Response.json(
          { error: '올바른 구매일을 입력해 주세요.' },
          { status: 400 },
        );
      }
      const existing = await db
        .prepare(
          'SELECT source_id AS sourceId, management_no AS managementNo FROM pc_overrides',
        )
        .all<{ sourceId: string; managementNo: string }>();
      const numbers = new Map(
        existing.results.map((row) => [row.sourceId, row.managementNo]),
      );
      if (
        sources.some(
          (asset) =>
            asset.id !== sourceId &&
            (numbers.get(asset.id) ?? asset.managementNo ?? asset.id) ===
              pc.managementNo,
        )
      ) {
        return Response.json(
          { error: '이미 사용 중인 PC 관리번호입니다.' },
          { status: 409 },
        );
      }
      const latest = await db
        .prepare(
          'SELECT location, start_date AS startDate FROM asset_movements WHERE asset_ref = ? ORDER BY COALESCE(start_date, created_at) DESC, created_at DESC, id DESC LIMIT 1',
        )
        .bind(sourceId)
        .first<{ location: string; startDate: string | null }>();
      const locationChanged =
        location !== (latest?.location ?? original.location);
      if (locationChanged && !isValidVehicleDate(locationDate)) {
        return Response.json(
          { error: '위치를 변경할 때는 실제 이동일을 입력해 주세요.' },
          { status: 400 },
        );
      }
      if (
        locationChanged &&
        latest?.startDate &&
        locationDate < latest.startDate
      ) {
        return Response.json(
          {
            error:
              '현재 위치 변경일은 마지막 이동일 이후로 입력해 주세요. 과거 기록은 이동 등록에서 추가할 수 있습니다.',
          },
          { status: 400 },
        );
      }
      const statements = [
        db
          .prepare(`INSERT INTO pc_overrides (source_id, management_no, data_json, updated_at)
        VALUES (?, ?, ?, ?) ON CONFLICT(source_id) DO UPDATE SET management_no = excluded.management_no, data_json = excluded.data_json, updated_at = excluded.updated_at`)
          .bind(sourceId, pc.managementNo, JSON.stringify(pc), now),
        db
          .prepare(
            "UPDATE registered_assets SET management_no = ? WHERE id = ? AND kind = 'pc'",
          )
          .bind(pc.managementNo, sourceId),
      ];
      if (locationChanged) {
        statements.push(
          db
            .prepare(
              'INSERT INTO asset_movements (asset_ref, location, start_date, note, created_at) VALUES (?, ?, ?, ?, ?)',
            )
            .bind(
              sourceId,
              location,
              locationDate,
              `PC 정보 수정으로 위치 변경${pc.user ? ' · 사용자: ' + pc.user : ''}`,
              now,
            ),
        );
      }
      await db.batch(statements);
      return Response.json({
        ok: true,
        sourceId,
        managementNo: pc.managementNo,
      });
    }

    if (action === 'vehicleRepair') {
      const assetRef = clean(body.assetRef, 80);
      const repairDate = clean(body.repairDate, 20);
      const description = clean(body.description, 2000);
      if (
        !(await vehicleNumbers()).some((vehicle) => vehicle.id === assetRef) ||
        !isValidVehicleDate(repairDate) ||
        !description
      ) {
        return Response.json(
          { error: '차량, 올바른 수리 날짜와 수리 내용을 입력해 주세요.' },
          { status: 400 },
        );
      }
      const id = crypto.randomUUID();
      await db
        .prepare(
          'INSERT OR IGNORE INTO vehicle_repairs (id, asset_ref, repair_date, description, created_at) VALUES (?, ?, ?, ?, ?)',
        )
        .bind(id, assetRef, repairDate, description, now)
        .run();
      const savedId = await db
        .prepare(
          'SELECT id FROM vehicle_repairs WHERE asset_ref = ? AND repair_date = ? AND description = ?',
        )
        .bind(assetRef, repairDate, description)
        .first('id');
      return Response.json({ ok: true, id: savedId });
    }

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

    if (action === 'vehicle') {
      const sourceRegistrationNo = clean(body.sourceRegistrationNo, 80);
      const previousRegistrationNo =
        clean(body.previousRegistrationNo, 20) || sourceRegistrationNo;
      const vehicle = cleanVehicle(body.vehicle);
      if (
        !sourceRegistrationNo ||
        !vehicle.registrationNo ||
        !vehicle.vehicleType
      ) {
        return Response.json(
          { error: '차량번호와 차량 종류는 필수입니다.' },
          { status: 400 },
        );
      }
      const sources = await vehicleNumbers();
      if (!sources.some((asset) => asset.id === sourceRegistrationNo)) {
        return Response.json(
          { error: '등록된 차량을 찾을 수 없습니다.' },
          { status: 400 },
        );
      }
      if (
        sources.some(
          (asset) =>
            asset.id !== sourceRegistrationNo &&
            asset.number === vehicle.registrationNo,
        )
      ) {
        return Response.json(
          { error: '이미 등록된 차량번호입니다.' },
          { status: 409 },
        );
      }
      await db.batch([
        db
          .prepare(`INSERT INTO vehicle_overrides (source_registration_no, data_json, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(source_registration_no) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`)
          .bind(sourceRegistrationNo, JSON.stringify(vehicle), now),
        db
          .prepare(
            "UPDATE registered_assets SET management_no = ? WHERE id = ? AND kind = 'vehicle'",
          )
          .bind(vehicle.registrationNo, sourceRegistrationNo),
        db
          .prepare(
            'UPDATE asset_movements SET asset_ref = ? WHERE asset_ref = ? OR asset_ref = ?',
          )
          .bind(
            vehicle.registrationNo,
            sourceRegistrationNo,
            previousRegistrationNo,
          ),
      ]);
      return Response.json({
        ok: true,
        registrationNo: vehicle.registrationNo,
      });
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
      { status: message.includes('UNIQUE') ? 409 : 500 },
    );
  }
}
