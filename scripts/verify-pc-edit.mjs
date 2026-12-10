import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { applyPcOverrides } from '../lib/pc-records.ts';

// Only run against a disposable local Wrangler database, never production.
const origin = 'http://localhost:3001';
const password = 'local-pc-edit-check';
const assets = JSON.parse(
  await fs.readFile(new URL('../lib/pc-assets.json', import.meta.url), 'utf8'),
);
const source = assets[0];
const sourceJson = JSON.stringify(source);
const login = await fetch(origin + '/auth/login', {
  method: 'POST',
  redirect: 'manual',
  headers: { Origin: origin },
  body: new URLSearchParams({ password }),
});
assert.equal(login.status, 303);
const cookie = login.headers.get('set-cookie').split(';')[0];
const headers = {
  Cookie: cookie,
  Origin: origin,
  'Content-Type': 'application/json',
};
const get = async () => {
  const response = await fetch(origin + '/api/catalog', { headers });
  assert.equal(response.status, 200);
  return response.json();
};
const save = async (payload, status = 200) => {
  const response = await fetch(origin + '/api/catalog', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  return data;
};
const before = await get();
assert.equal(
  before.pcOverrides.length,
  0,
  'Use a fresh disposable local database',
);
const pc = {
  ...source,
  managementNo: 'PC-EDIT-CHECK',
  user: '저장 확인',
  cpu: 'Intel check CPU',
  ram: '32GB',
  ssd: '1TB',
  hdd: '2TB',
  gpu: '확인 GPU',
  note: 'PC 편집 저장 확인',
  purchaseDate: '2026-12-10',
  history: [],
  id: 'must-not-replace-source-id',
};
const payload = {
  action: 'pc',
  sourceId: source.id,
  pc,
  location: source.location,
};
await save({ ...payload, sourceId: 'not-a-pc' }, 400);
await save({ ...payload, pc: { ...pc, type: '모니터' } }, 400);
await save({ ...payload, pc: { ...pc, purchaseDate: '2026-02-30' } }, 400);
await save({ ...payload, location: '본사(3층)' }, 400);
assert.equal(
  (await get()).pcOverrides.length,
  0,
  'Invalid writes must not change data',
);
await save(payload);
let catalog = await get();
assert.equal(catalog.pcOverrides.length, 1);
assert.equal(
  catalog.movements.length,
  before.movements.length,
  'Specification changes must not create a movement',
);
const merged = applyPcOverrides(assets, catalog.pcOverrides)[0];
assert.equal(merged.managementNo, 'PC-EDIT-CHECK');
assert.equal(merged.ram, '32GB');
assert.equal(merged.id, source.id);
assert.deepEqual(merged.history, source.history);
assert.equal(catalog.pcOverrides[0].data.history, undefined);
await save(
  {
    ...payload,
    pc: { ...pc, managementNo: assets[1].managementNo ?? assets[1].id },
  },
  409,
);
await save({ ...payload, location: '본사(3층)', locationDate: '2026-12-10' });
catalog = await get();
assert.equal(catalog.movements.length, before.movements.length + 1);
assert.equal(catalog.movements[0].assetRef, source.id);
assert.equal(catalog.movements[0].startDate, '2026-12-10');
await save({ ...payload, location: '본사(3층)', locationDate: '2026-12-10' });
assert.equal(
  (await get()).movements.length,
  catalog.movements.length,
  'Retry must not duplicate the location change',
);
await save({ ...payload, location: '동인동', locationDate: '2026-12-09' }, 400);
await save({ ...payload, location: '동인동', locationDate: '2026-12-10' });
catalog = await get();
assert.equal(catalog.movements[0].location, '동인동');
assert.equal(catalog.movements.length, before.movements.length + 2);
assert.equal(catalog.pcOverrides.length, 1);
assert.equal(
  JSON.stringify(assets[0]),
  sourceJson,
  'Original catalog and movement history must remain unchanged',
);
console.log(
  'PC edit verified: persistence, immutable source ID/history, duplicate number validation, date validation, atomic location history and retry handling.',
);

assert.equal(catalog.registeredPcs.length, 0);
assert.equal(catalog.registeredVehicles.length, 0);
const newPc = { ...pc, managementNo: 'PC-NEW-CHECK', type: 'PC' };
await save(
  {
    action: 'pcCreate',
    pc: { ...newPc, managementNo: '' },
    location: '본사(3층)',
  },
  400,
);
await save(
  {
    action: 'pcCreate',
    pc: { ...newPc, managementNo: 'PC-EDIT-CHECK' },
    location: '본사(3층)',
  },
  409,
);
const addedPc = await save(
  { action: 'pcCreate', pc: newPc, location: '본사(3층)' },
  201,
);
catalog = await get();
assert.equal(catalog.registeredPcs.length, 1);
assert.equal(catalog.registeredPcs[0].id, addedPc.sourceId);
assert.equal(
  catalog.registeredPcs[0].history[0].inDate,
  null,
  'Do not invent an initial placement date',
);
assert.equal(catalog.registeredPcs[0].history[0].location, '본사(3층)');
assert.equal(catalog.registeredPcs[0].type, 'PC');
await save({ action: 'pcCreate', pc: newPc, location: '본사(3층)' }, 409);
await save({
  action: 'pc',
  sourceId: addedPc.sourceId,
  pc: { ...newPc, managementNo: 'PC-NEW-EDITED', ram: '64GB' },
  location: '서버실',
  locationDate: '2026-12-10',
});
catalog = await get();
const editedPc = applyPcOverrides(
  catalog.registeredPcs,
  catalog.pcOverrides,
)[0];
assert.equal(editedPc.managementNo, 'PC-NEW-EDITED');
assert.equal(editedPc.ram, '64GB');
assert.equal(
  catalog.movements.find((row) => row.assetRef === addedPc.sourceId).location,
  '서버실',
);
await save(
  {
    action: 'pcCreate',
    pc: { ...newPc, managementNo: 'PC-NEW-EDITED' },
    location: '본사(3층)',
  },
  409,
);

const originals = JSON.parse(
  await fs.readFile(
    new URL('../lib/vehicle-assets.json', import.meta.url),
    'utf8',
  ),
);
const newVehicle = {
  registrationNo: 'TEST-VEHICLE-ADD',
  vehicleType: '등록 확인 승용차',
  user: '동인동',
  insuranceStart: '2026-12-10',
  insuranceEnd: '2027-12-10',
  insurancePremium: '1000',
};
await save(
  {
    action: 'vehicleCreate',
    vehicle: { ...newVehicle, registrationNo: originals[0].registrationNo },
  },
  409,
);
await save(
  {
    action: 'vehicleCreate',
    vehicle: { ...newVehicle, inspectionExpiry: '2026-02-30' },
  },
  400,
);
const addedVehicle = await save(
  { action: 'vehicleCreate', vehicle: newVehicle, placementDate: '2026-12-10' },
  201,
);
await save({ action: 'vehicleCreate', vehicle: newVehicle }, 409);
catalog = await get();
assert.equal(catalog.registeredVehicles.length, 1);
assert.equal(
  catalog.registeredVehicles[0].sourceRegistrationNo,
  addedVehicle.sourceRegistrationNo,
);
assert.equal(catalog.registeredVehicles[0].insurancePremium, 1000);
assert.equal(
  catalog.movements.find((row) => row.assetRef === newVehicle.registrationNo)
    .startDate,
  '2026-12-10',
);
await save({
  action: 'vehicleRepair',
  assetRef: addedVehicle.sourceRegistrationNo,
  repairDate: '2026-12-10',
  description: '신규 차량 수리 확인',
});
const renamedVehicle = { ...newVehicle, registrationNo: 'TEST-VEHICLE-EDIT' };
await save({
  action: 'vehicle',
  sourceRegistrationNo: addedVehicle.sourceRegistrationNo,
  previousRegistrationNo: newVehicle.registrationNo,
  vehicle: renamedVehicle,
});
catalog = await get();
assert.equal(
  catalog.vehicleOverrides.find(
    (row) => row.sourceRegistrationNo === addedVehicle.sourceRegistrationNo,
  ).data.registrationNo,
  renamedVehicle.registrationNo,
);
assert.ok(
  catalog.movements.some(
    (row) => row.assetRef === renamedVehicle.registrationNo,
  ),
);
assert.ok(
  catalog.vehicleRepairs.some(
    (row) => row.assetRef === addedVehicle.sourceRegistrationNo,
  ),
);
await save({
  action: 'vehicleRepair',
  assetRef: addedVehicle.sourceRegistrationNo,
  repairDate: '2026-12-10',
  description: '번호 변경 후 수리 확인',
});
await save({ action: 'vehicleCreate', vehicle: renamedVehicle }, 409);
await save(
  {
    action: 'vehicle',
    sourceRegistrationNo: addedVehicle.sourceRegistrationNo,
    vehicle: { ...newVehicle, registrationNo: originals[0].registrationNo },
  },
  409,
);
console.log(
  'PC and vehicle registration verified: persistence, duplicate prevention, optional actual placement dates, editing new assets and repair/movement links after renumbering.',
);
