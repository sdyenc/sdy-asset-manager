export type PcInfo = {
  managementNo: string;
  type: string;
  user: string;
  title: string;
  cpu: string;
  gpu: string;
  ram: string;
  ssd: string;
  hdd: string;
  purchaseDate: string | null;
  note: string;
  failure: string;
};

export type PcOverride = {
  sourceId: string;
  data: PcInfo;
  updatedAt: string;
};

export function cleanPcInfo(value: unknown): PcInfo {
  const pc = (value && typeof value === 'object' ? value : {}) as Record<
    string,
    unknown
  >;
  const text = (key: string, max: number) =>
    typeof pc[key] === 'string' ? pc[key].trim().slice(0, max) : '';
  return {
    managementNo: text('managementNo', 60),
    type: text('type', 20),
    user: text('user', 120),
    title: text('title', 120),
    cpu: text('cpu', 240),
    gpu: text('gpu', 240),
    ram: text('ram', 120),
    ssd: text('ssd', 120),
    hdd: text('hdd', 120),
    purchaseDate: text('purchaseDate', 20) || null,
    note: text('note', 12000),
    failure: text('failure', 4000),
  };
}

// The original ID and source movement history never change when editing a PC.
export function applyPcOverrides<T extends { id: string }>(
  assets: T[],
  overrides: PcOverride[],
) {
  const byId = new Map(overrides.map((item) => [item.sourceId, item.data]));
  return assets.map((asset) => ({
    ...asset,
    ...(byId.has(asset.id) ? cleanPcInfo(byId.get(asset.id)) : {}),
  }));
}
