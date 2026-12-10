'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Boxes,
  Box,
  Building2,
  Car,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CheckCircle2,
  Container,
  Download,
  HardDrive,
  HardHat,
  Laptop,
  MapPin,
  Menu,
  Monitor,
  PackageOpen,
  Plus,
  Search,
  ShieldCheck,
  Server,
  Clock3,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  VehicleInsuranceTable,
  VehicleRepairPanel,
} from '@/components/vehicle-panels';
import {
  splitVehicleNotes,
  vehicleMemoHistory,
  vehicleTimeline,
  type VehicleRepair,
} from '@/lib/vehicle-records';
import { applyPcOverrides, type PcOverride } from '@/lib/pc-records';

type PcHistory = {
  location: string;
  user: string;
  inDate: string | null;
  outDate: string | null;
  note: string;
  inDateText?: string;
  outDateText?: string;
  kind?: string;
  source?: string;
  observations?: { date: string; label: string }[];
};
type PcAsset = {
  id: string;
  managementNo?: string;
  location: string;
  user: string;
  title: string;
  type: string;
  cpu: string;
  gpu: string;
  ram: string;
  ssd: string;
  hdd: string;
  inDate: string | null;
  outDate: string | null;
  purchaseDate: string | null;
  note: string;
  failure: string;
  flags: string[];
  history: PcHistory[];
};
type VehicleAsset = {
  sourceRegistrationNo?: string;
  registrationNo: string;
  user: string;
  completionDate: string;
  vehicleType: string;
  inspectionPeriod: string;
  inspectionDate?: string | null;
  inspectionExpiry: string | null;
  useStartDate: string | null;
  useStartText: string;
  purchasePrice?: number | null;
  insuranceStart: string | null;
  insuranceEnd: string | null;
  insurer: string;
  emergencyCoverage: string;
  emergencyPhone: string;
  driverScope: string;
  transmission: string;
  vehicleValueManwon: number | null;
  insurancePremium: number | null;
  note: string;
  repairHistory: string;
  modelYear: string;
  equipment: string;
  status: string;
  statusLabel: string;
};
type VehicleOverride = {
  sourceRegistrationNo: string;
  data: Partial<VehicleAsset>;
  updatedAt: string;
};
type Category = {
  id: string;
  name: string;
  kind: string;
  color: string;
  createdAt?: string;
};
type CustomAsset = {
  id: string;
  categoryId: string;
  managementNo: string;
  name: string;
  specification: string | null;
  purchaseDate: string | null;
  purchasePrice: number | null;
  currentLocation: string | null;
  manager: string | null;
  status: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};
type StoredMovement = {
  id: number;
  assetRef: string;
  location: string;
  startDate: string | null;
  endDate: string | null;
  note: string | null;
  createdAt: string;
};
type DetailHistory = {
  location: string;
  manager: string;
  startDate: string | null;
  endDate: string | null;
  note: string;
  startDateText?: string;
  endDateText?: string;
  kind?: string;
  source?: string;
  observations?: { date: string; label: string }[];
  current?: boolean;
};
type DetailAsset = {
  ref: string;
  categoryId: string;
  categoryName: string;
  name: string;
  specification: string;
  currentLocation: string;
  manager: string;
  status: string;
  purchaseDate: string | null;
  purchasePrice: number | null;
  note: string;
  warning: string;
  history: DetailHistory[];
  pc?: PcAsset;
  vehicle?: VehicleAsset;
};

const PAGE_SIZE = 12;
const PC_LOCATION_TABS = [
  '동인동',
  '현장별',
  '본사3층',
  '본사4층',
  '서버실',
] as const;
const PC_OTHER_LOCATION_TABS = ['전체', '본사 기타', '위치 확인 필요'] as const;
const PC_LOCATION_STYLES: Record<
  (typeof PC_LOCATION_TABS)[number],
  { icon: typeof MapPin; card: string; badge: string }
> = {
  동인동: {
    icon: MapPin,
    card: 'before:bg-teal-500 hover:border-teal-300 data-active:border-teal-500 data-active:bg-teal-50 data-active:ring-teal-500/15',
    badge: 'bg-teal-100 text-teal-700',
  },
  현장별: {
    icon: HardHat,
    card: 'before:bg-blue-500 hover:border-blue-300 data-active:border-blue-500 data-active:bg-blue-50 data-active:ring-blue-500/15',
    badge: 'bg-blue-100 text-blue-700',
  },
  본사3층: {
    icon: Building2,
    card: 'before:bg-violet-500 hover:border-violet-300 data-active:border-violet-500 data-active:bg-violet-50 data-active:ring-violet-500/15',
    badge: 'bg-violet-100 text-violet-700',
  },
  본사4층: {
    icon: Building2,
    card: 'before:bg-amber-500 hover:border-amber-300 data-active:border-amber-500 data-active:bg-amber-50 data-active:ring-amber-500/15',
    badge: 'bg-amber-100 text-amber-700',
  },
  서버실: {
    icon: Server,
    card: 'before:bg-slate-500 hover:border-slate-400 data-active:border-slate-500 data-active:bg-slate-50 data-active:ring-slate-500/15',
    badge: 'bg-slate-100 text-slate-700',
  },
};

function pcLocationGroup(location: string) {
  const place = location.replace(/\s+/g, '');
  if (/미확인|확인필요|분실|매각/.test(place)) return '위치 확인 필요';
  if (/서버|대회의실/.test(place)) return '서버실';
  if (place.includes('동인')) return '동인동';
  if (/3층|3F/i.test(place)) return '본사3층';
  if (/4층|4F/i.test(place)) return '본사4층';
  if (placeKind(location) === 'office') return '본사 기타';
  return '현장별';
}
const DEFAULT_CATEGORIES: Category[] = [
  { id: 'pc', name: 'PC', kind: 'pc', color: 'emerald' },
  { id: 'vehicle', name: '차량', kind: 'vehicle', color: 'amber' },
];

function placeKind(location: string) {
  if (!location || /미확인|확인 필요|분실|매각/.test(location))
    return 'unknown';
  if (
    /본사|신동양기업|창고|임원|총무|구매|설계|회의실|식당|동인|[34]층/.test(
      location,
    ) ||
    /^(회계|인사|물류|견적|업무개선|법무팀|공무팀?|안전|대표님 사용|박태은대표 사용|부회장님 사용)$/.test(
      location,
    )
  )
    return 'office';
  return 'site';
}

function formatDate(value: string | null) {
  return value ? value.replaceAll('-', '. ') : '-';
}
function periodStart(value: string) {
  const match = value.match(/(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  return match
    ? `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
    : null;
}
function formatWon(value: number | null) {
  return value ? `${new Intl.NumberFormat('ko-KR').format(value)}원` : '-';
}

export default function AssetDashboard({
  initialAssets,
  initialVehicles,
}: {
  initialAssets: PcAsset[];
  initialVehicles: VehicleAsset[];
}) {
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [customAssets, setCustomAssets] = useState<CustomAsset[]>([]);
  const [movements, setMovements] = useState<StoredMovement[]>([]);
  const [pcOverrides, setPcOverrides] = useState<PcOverride[]>([]);
  const [registeredPcs, setRegisteredPcs] = useState<PcAsset[]>([]);
  const [registeredVehicles, setRegisteredVehicles] = useState<VehicleAsset[]>(
    [],
  );
  const [vehicleRepairs, setVehicleRepairs] = useState<VehicleRepair[]>([]);
  const [vehicleOverrides, setVehicleOverrides] = useState<VehicleOverride[]>(
    [],
  );
  const [activeCategory, setActiveCategory] = useState('pc');
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState(false);
  const [assetDialog, setAssetDialog] = useState(false);
  const [registrationKind, setRegistrationKind] = useState<
    'pc' | 'vehicle' | null
  >(null);
  const [message, setMessage] = useState('');

  async function loadCatalog() {
    try {
      const response = await fetch('/api/catalog', { cache: 'no-store' });
      const data = (await response.json()) as {
        categories?: Category[];
        assets?: CustomAsset[];
        movements?: StoredMovement[];
        vehicleOverrides?: VehicleOverride[];
        vehicleRepairs?: VehicleRepair[];
        pcOverrides?: PcOverride[];
        registeredPcs?: PcAsset[];
        registeredVehicles?: VehicleAsset[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error);
      setCategories(
        (data.categories?.length ? data.categories : DEFAULT_CATEGORIES).filter(
          (item) => item.id !== 'container' && item.kind !== 'container',
        ),
      );
      setCustomAssets(data.assets ?? []);
      setMovements(data.movements ?? []);
      setVehicleOverrides(data.vehicleOverrides ?? []);
      setVehicleRepairs(data.vehicleRepairs ?? []);
      setPcOverrides(data.pcOverrides ?? []);
      setRegisteredPcs(data.registeredPcs ?? []);
      setRegisteredVehicles(data.registeredVehicles ?? []);
    } catch {
      setMessage(
        '저장소 연결을 확인하고 있습니다. PC 데이터는 계속 볼 수 있습니다.',
      );
    }
  }

  useEffect(() => {
    void loadCatalog();
    const refresh = () => {
      if (document.visibilityState === 'visible') void loadCatalog();
    };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const pcs = useMemo(
    () => applyPcOverrides([...registeredPcs, ...initialAssets], pcOverrides),
    [initialAssets, registeredPcs, pcOverrides],
  );
  const vehicles = useMemo(
    () =>
      [...registeredVehicles, ...initialVehicles].map((asset) => {
        const sourceId = asset.sourceRegistrationNo ?? asset.registrationNo;
        const override = vehicleOverrides.find(
          (item) => item.sourceRegistrationNo === sourceId,
        );
        return {
          ...asset,
          inspectionDate:
            asset.inspectionDate ?? periodStart(asset.inspectionPeriod),
          purchasePrice: asset.purchasePrice ?? null,
          ...override?.data,
          sourceRegistrationNo: sourceId,
        };
      }),
    [initialVehicles, registeredVehicles, vehicleOverrides],
  );

  const category =
    categories.find((item) => item.id === activeCategory) ??
    categories[0] ??
    DEFAULT_CATEGORIES[0];
  const detail = useMemo(() => {
    if (!selectedRef) return null;
    const extra = movements
      .filter((item) => item.assetRef === selectedRef)
      .sort(
        (a, b) =>
          (a.startDate ?? a.createdAt).localeCompare(
            b.startDate ?? b.createdAt,
          ) ||
          a.createdAt.localeCompare(b.createdAt) ||
          a.id - b.id,
      );
    const pc = pcs.find((item) => item.id === selectedRef);
    if (pc) {
      const original = pc.history.map((item) => ({
        location: item.location,
        manager: item.user,
        startDate: item.inDate,
        endDate: item.outDate,
        note: item.note,
        startDateText: item.inDateText,
        endDateText: item.outDateText,
        kind: item.kind,
        source: item.source,
        observations: item.observations,
      }));
      const added = extra.map((item) => ({
        location: item.location,
        manager: '',
        startDate: item.startDate,
        endDate: item.endDate,
        note: item.note ?? '',
      }));
      const latest = added.at(-1);
      return {
        ref: pc.id,
        categoryId: 'pc',
        categoryName: 'PC',
        name: pc.type,
        specification: `${pc.cpu} · RAM ${pc.ram} · SSD ${pc.ssd}`,
        currentLocation: latest?.location ?? pc.location,
        manager: pc.user,
        status: pcLocationGroup(latest?.location ?? pc.location),
        purchaseDate: pc.purchaseDate,
        purchasePrice: null,
        note: pc.note,
        warning: pc.failure,
        history: [...original, ...added],
        pc,
      } satisfies DetailAsset;
    }
    const vehicle = vehicles.find(
      (item) => item.registrationNo === selectedRef,
    );
    if (vehicle) {
      const added = extra.map((item) => ({
        location: item.location,
        manager: vehicle.user,
        startDate: item.startDate,
        endDate: item.endDate,
        note: item.note ?? '',
      }));
      const history = vehicleTimeline(
        vehicle.note,
        vehicle.repairHistory,
        added,
        added.at(-1)?.location ?? vehicle.user,
      );
      return {
        ref: vehicle.registrationNo,
        categoryId: 'vehicle',
        categoryName: '차량',
        name: vehicle.vehicleType,
        specification:
          [
            vehicle.modelYear && `${vehicle.modelYear}년식`,
            vehicle.transmission,
          ]
            .filter(Boolean)
            .join(' · ') || '-',
        currentLocation: added.at(-1)?.location ?? vehicle.user,
        manager: vehicle.user,
        status: vehicle.statusLabel,
        purchaseDate: vehicle.useStartDate,
        purchasePrice: vehicle.purchasePrice ?? null,
        note: splitVehicleNotes(vehicle.note).memo,
        warning: '',
        history,
        vehicle,
      } satisfies DetailAsset;
    }
    const asset = customAssets.find(
      (item) => item.managementNo === selectedRef,
    );
    if (!asset) return null;
    const added = extra.map((item) => ({
      location: item.location,
      manager: asset.manager ?? '',
      startDate: item.startDate,
      endDate: item.endDate,
      note: item.note ?? '',
    }));
    const base =
      added.length || !asset.currentLocation
        ? []
        : [
            {
              location: asset.currentLocation,
              manager: asset.manager ?? '',
              startDate: asset.purchaseDate,
              endDate: null,
              note: '자산 등록 시 입력한 최초 위치',
            },
          ];
    return {
      ref: asset.managementNo,
      categoryId: asset.categoryId,
      categoryName:
        categories.find((item) => item.id === asset.categoryId)?.name ?? '자산',
      name: asset.name,
      specification: asset.specification ?? '-',
      currentLocation:
        added.at(-1)?.location ?? asset.currentLocation ?? '위치 미확인',
      manager: asset.manager ?? '미지정',
      status: asset.status,
      purchaseDate: asset.purchaseDate,
      purchasePrice: asset.purchasePrice,
      note: asset.note ?? '',
      warning: '',
      history: [...base, ...added],
    } satisfies DetailAsset;
  }, [selectedRef, movements, pcs, vehicles, customAssets, categories]);

  function selectCategory(id: string) {
    setActiveCategory(id);
    setSelectedRef(null);
    setMobileMenu(false);
    setMessage('');
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <CategorySidebar
        categories={categories}
        active={activeCategory}
        pcCount={pcs.length}
        vehicleCount={vehicles.length}
        customAssets={customAssets}
        open={mobileMenu}
        onClose={() => setMobileMenu(false)}
        onSelect={selectCategory}
        onAdd={() => setCategoryDialog(true)}
      />
      <section className="lg:pl-[276px]">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b bg-background/90 px-4 shadow-[0_6px_24px_rgba(31,91,190,.06)] backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="메뉴 열기"
              onClick={() => setMobileMenu(true)}
            >
              <Menu />
            </Button>
            <span
              className={`hidden size-10 place-items-center rounded-xl border shadow-sm sm:grid ${category.kind === 'vehicle' ? 'border-amber-200 bg-amber-50 text-amber-700' : category.kind === 'container' ? 'border-sky-200 bg-sky-50 text-sky-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}
            >
              {category.kind === 'vehicle' ? (
                <Car className="size-[18px]" />
              ) : category.kind === 'container' ? (
                <Container className="size-[18px]" />
              ) : category.kind === 'pc' ? (
                <Monitor className="size-[18px]" />
              ) : (
                <Boxes className="size-[18px]" />
              )}
            </span>
            <div>
              <p className="hidden text-[11px] font-black tracking-[.12em] text-muted-foreground sm:block">
                ASSET CATEGORY
              </p>
              <h1 className="text-lg font-black tracking-[-.035em] sm:text-[22px]">
                {category.name} 관리
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!['pc', 'vehicle'].includes(activeCategory) && (
              <Button className="h-9" onClick={() => setAssetDialog(true)}>
                <Plus /> 자산 등록
              </Button>
            )}
          </div>
        </header>
        {message && (
          <div className="mx-auto mt-4 max-w-[1460px] px-4 sm:px-8">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
              {message}
            </div>
          </div>
        )}
        {activeCategory === 'pc' ? (
          <PcView
            assets={pcs}
            movements={movements}
            onSelect={setSelectedRef}
            onAdd={() => setRegistrationKind('pc')}
          />
        ) : activeCategory === 'vehicle' ? (
          <VehicleView
            assets={vehicles}
            movements={movements}
            onSelect={setSelectedRef}
            onAdd={() => setRegistrationKind('vehicle')}
          />
        ) : (
          <CategoryView
            category={category}
            assets={customAssets.filter(
              (item) => item.categoryId === activeCategory,
            )}
            onSelect={setSelectedRef}
            onAdd={() => setAssetDialog(true)}
          />
        )}
      </section>
      <CategoryDialog
        open={categoryDialog}
        onOpenChange={setCategoryDialog}
        onSaved={async (id) => {
          await loadCatalog();
          setActiveCategory(id);
        }}
        setMessage={setMessage}
      />
      <AssetDialog
        open={assetDialog}
        onOpenChange={setAssetDialog}
        category={category}
        onSaved={loadCatalog}
        setMessage={setMessage}
      />
      <AssetRegistrationSheet
        kind={registrationKind}
        onOpenChange={(open) => !open && setRegistrationKind(null)}
        setMessage={setMessage}
        onSaved={async (ref) => {
          const kind = registrationKind;
          await loadCatalog();
          setRegistrationKind(null);
          if (kind) setActiveCategory(kind);
          setSelectedRef(ref);
        }}
      />
      <AssetDetail
        key={detail?.ref ?? 'none'}
        asset={detail}
        open={Boolean(selectedRef)}
        onOpenChange={(open) => !open && setSelectedRef(null)}
        onMovementSaved={loadCatalog}
        onPcSaved={loadCatalog}
        repairs={vehicleRepairs}
        onVehicleSaved={async (registrationNo) => {
          await loadCatalog();
          setSelectedRef(registrationNo);
        }}
        setMessage={setMessage}
      />
    </main>
  );
}

function CategorySidebar({
  categories,
  active,
  pcCount,
  vehicleCount,
  customAssets,
  open,
  onClose,
  onSelect,
  onAdd,
}: {
  categories: Category[];
  active: string;
  pcCount: number;
  vehicleCount: number;
  customAssets: CustomAsset[];
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
}) {
  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/20 backdrop-blur-sm lg:hidden ${open ? 'block' : 'hidden'}`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[276px] flex-col border-r bg-sidebar transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-20 items-center gap-3.5 border-b px-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <HardDrive className="size-5" />
          </span>
          <div>
            <p className="text-xl font-black leading-tight tracking-[-.04em]">
              SDY 자산관리
            </p>
            <p className="mt-0.5 text-[10px] font-bold tracking-[.16em] text-muted-foreground">
              ASSET CONTROL
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto lg:hidden"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        <nav
          className="flex-1 overflow-y-auto px-3 py-5"
          aria-label="자산 카테고리"
        >
          <div className="mb-3 flex items-center justify-between px-3">
            <p className="text-[11px] font-extrabold tracking-[.12em] text-muted-foreground">
              자산 카테고리
            </p>
            <button
              onClick={onAdd}
              className="grid size-6 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
              aria-label="새 카테고리 추가"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
          {categories.map((category) => {
            const Icon =
              category.kind === 'pc'
                ? Monitor
                : category.kind === 'container'
                  ? Container
                  : category.kind === 'vehicle'
                    ? Car
                    : Boxes;
            const count =
              category.id === 'pc'
                ? pcCount
                : category.id === 'vehicle'
                  ? vehicleCount
                  : customAssets.filter(
                      (item) => item.categoryId === category.id,
                    ).length;
            return (
              <button
                key={category.id}
                onClick={() => onSelect(category.id)}
                className={`nav-item w-full ${active === category.id ? 'nav-item-active' : ''}`}
              >
                <span
                  className={`nav-icon ${category.kind === 'vehicle' ? 'text-amber-700' : category.kind === 'container' ? 'text-sky-700' : category.kind === 'pc' ? 'text-emerald-700' : 'text-violet-700'}`}
                >
                  <Icon />
                </span>
                {category.name}
                <span className="nav-count ml-auto">{count}</span>
              </button>
            );
          })}
          <button
            onClick={onAdd}
            className="mt-3 flex h-11 w-full items-center gap-2 rounded-xl border border-dashed px-3 text-[13px] font-bold text-muted-foreground transition hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
          >
            <Plus className="size-4" />새 카테고리 만들기
          </button>
        </nav>
      </aside>
    </>
  );
}

function PcView({
  assets,
  movements,
  onSelect,
  onAdd,
}: {
  assets: PcAsset[];
  movements: StoredMovement[];
  onSelect: (ref: string) => void;
  onAdd: () => void;
}) {
  const [locationTab, setLocationTab] = useState<string>('전체');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const currentMovement = useCallback(
    (asset: PcAsset) =>
      movements
        .filter((item) => item.assetRef === asset.id)
        .sort(
          (a, b) =>
            (a.startDate ?? a.createdAt).localeCompare(
              b.startDate ?? b.createdAt,
            ) ||
            a.createdAt.localeCompare(b.createdAt) ||
            a.id - b.id,
        )
        .at(-1),
    [movements],
  );
  const currentLocation = useCallback(
    (asset: PcAsset) => currentMovement(asset)?.location ?? asset.location,
    [currentMovement],
  );
  const stats = useMemo(
    () => ({
      notebook: assets.filter((asset) => asset.type === '노트북').length,
      pc: assets.filter(
        (asset) => asset.type === 'PC' || asset.type === '데스크탑',
      ).length,
    }),
    [assets],
  );
  const filtered = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('ko');
    return assets.filter((asset) => {
      const location = currentLocation(asset);
      const kind =
        asset.type === '노트북'
          ? 'laptop'
          : asset.type === 'PC' || asset.type === '데스크탑'
            ? 'pc'
            : 'unknown';
      return (
        (locationTab === '전체' || pcLocationGroup(location) === locationTab) &&
        (!keyword ||
          [
            asset.id,
            asset.managementNo ?? asset.id,
            location,
            asset.user,
            asset.type,
            asset.cpu,
            asset.note,
          ].some((value) => value.toLocaleLowerCase('ko').includes(keyword))) &&
        (typeFilter === 'all' || typeFilter === kind)
      );
    });
  }, [assets, currentLocation, search, typeFilter, locationTab]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  function reset() {
    setPage(1);
  }
  function exportCsv() {
    const headers = [
      '관리번호',
      '구분',
      '현재 위치',
      '사용자',
      'CPU',
      'GPU',
      'RAM',
      'SSD',
      'HDD',
    ];
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const rows = filtered.map((a) =>
      [
        a.managementNo ?? a.id,
        a.type,
        currentLocation(a),
        a.user,
        a.cpu,
        a.gpu,
        a.ram,
        a.ssd,
        a.hdd,
      ]
        .map(esc)
        .join(','),
    );
    const blob = new Blob([`\uFEFF${headers.join(',')}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'PC_자산현황.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }
  function exportHistoryCsv() {
    const headers = [
      '관리번호',
      '기록 구분',
      '위치',
      '사용자',
      '입고일 또는 이동일',
      '출고일',
      '확인일',
      '비고',
      '원본 위치',
    ];
    const rows = filtered.flatMap((asset) => [
      ...asset.history.map((item) => [
        asset.managementNo ?? asset.id,
        item.kind ?? '원장 위치',
        item.location,
        item.user,
        item.inDateText ?? item.inDate ?? '',
        item.outDateText ?? item.outDate ?? '',
        item.observations
          ?.map((record) => `${record.date} ${record.label}`)
          .join('\n') ?? '',
        item.note,
        item.source ?? '',
      ]),
      ...movements
        .filter((item) => item.assetRef === asset.id)
        .map((item) => [
          asset.managementNo ?? asset.id,
          '추가 이동',
          item.location,
          '',
          item.startDate ?? '',
          item.endDate ?? '',
          '',
          item.note ?? '',
          '프로그램 등록',
        ]),
    ]);
    const esc = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const blob = new Blob(
      [
        `\uFEFF${[headers, ...rows].map((row) => row.map(esc).join(',')).join('\n')}`,
      ],
      { type: 'text/csv;charset=utf-8' },
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'PC_전체이동이력.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <Tabs
      value={locationTab}
      onValueChange={(value) => {
        setLocationTab(String(value));
        reset();
      }}
      className="mx-auto max-w-[1460px] gap-0 p-4 sm:p-8"
    >
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-base font-extrabold text-primary">PC 전용 관리</p>
          <p className="mt-1 text-sm text-muted-foreground">
            총 {assets.length}개 · PC {stats.pc} · 노트북 {stats.notebook}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAdd}>
            <Plus /> PC 자산 추가
          </Button>
          <Button
            variant="outline"
            className="w-fit bg-white"
            onClick={exportCsv}
          >
            <Download /> PC 목록 내보내기
          </Button>
          <Button
            variant="outline"
            className="w-fit bg-white"
            onClick={exportHistoryCsv}
          >
            <Download /> 이동 이력 내보내기
          </Button>
        </div>
      </div>
      <div className="mb-5">
        <TabsList
          aria-label="PC 현재 위치"
          className="grid h-auto w-full grid-cols-2 gap-3 rounded-none bg-transparent p-0 group-data-horizontal/tabs:h-auto sm:grid-cols-3 xl:grid-cols-5"
        >
          {PC_LOCATION_TABS.map((place) => {
            const style = PC_LOCATION_STYLES[place];
            const Icon = style.icon;
            const count = assets.filter(
              (asset) => pcLocationGroup(currentLocation(asset)) === place,
            ).length;
            return (
              <TabsTrigger
                key={place}
                value={place}
                className={`summary-card h-auto min-h-[130px] items-start justify-start gap-3 border-border bg-card px-4 py-5 text-left whitespace-normal text-foreground hover:shadow-md data-active:text-foreground data-active:ring-2 ${style.card}`}
              >
                <span
                  className={`summary-icon ${style.badge}`}
                  aria-hidden="true"
                >
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold text-muted-foreground">
                    {place}
                  </span>
                  <span className="mt-2 block text-[30px] font-black tracking-[-.05em] tabular-nums">
                    {count}
                    <span className="ml-1 text-[13px] font-bold">대</span>
                  </span>
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>
        <TabsList
          aria-label="PC 전체 및 기타 위치"
          className="mt-4 h-auto flex-wrap justify-start gap-1 bg-transparent p-0 group-data-horizontal/tabs:h-auto"
        >
          {PC_OTHER_LOCATION_TABS.map((place) => (
            <TabsTrigger
              key={place}
              value={place}
              className="gap-2 rounded-lg px-3 py-2 text-xs data-active:bg-white data-active:shadow-sm"
            >
              {place}
              <span className="tabular-nums text-muted-foreground">
                {place === '전체'
                  ? assets.length
                  : assets.filter(
                      (asset) =>
                        pcLocationGroup(currentLocation(asset)) === place,
                    ).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={locationTab}>
        <section className="overflow-hidden rounded-2xl border bg-card shadow-[0_10px_35px_rgba(31,91,190,.06)]">
          <div className="border-b px-5 py-4 sm:px-6">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div>
                <h2 className="text-base font-black">
                  {locationTab === '전체'
                    ? 'PC 자산 목록'
                    : `${locationTab} PC 자산 목록`}
                  <span className="ml-2 text-sm text-muted-foreground">
                    {filtered.length}개
                  </span>
                </h2>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  관리번호를 누르면 이동 위치와 날짜를 추가할 수 있습니다.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative sm:w-[250px]">
                  <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      reset();
                    }}
                    className="h-9 bg-background pl-8"
                    placeholder="관리번호, 현장, 사용자 검색"
                  />
                </div>
                <NativeSelect
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    reset();
                  }}
                >
                  <NativeSelectOption value="all">모든 장비</NativeSelectOption>
                  <NativeSelectOption value="pc">
                    PC·데스크탑
                  </NativeSelectOption>
                  <NativeSelectOption value="laptop">노트북</NativeSelectOption>
                  <NativeSelectOption value="unknown">
                    미분류
                  </NativeSelectOption>
                </NativeSelect>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-muted/55 text-xs font-bold text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">관리번호 / 구분</th>
                  <th className="px-3 py-3">현재 위치</th>
                  <th className="px-3 py-3">사용자</th>
                  <th className="px-3 py-3">주요 사양</th>
                  <th className="px-3 py-3">최근 일자</th>
                  <th className="px-6 py-3">이력</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((asset) => {
                  const location = currentLocation(asset);
                  return (
                    <tr
                      key={asset.id}
                      className="cursor-pointer border-t transition hover:bg-muted/35"
                      onClick={() => onSelect(asset.id)}
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 place-items-center rounded-xl bg-muted text-primary">
                            {asset.type === '노트북' ? (
                              <Laptop className="size-4" />
                            ) : (
                              <Monitor className="size-4" />
                            )}
                          </span>
                          <div>
                            <p className="font-extrabold text-primary hover:underline">
                              {asset.managementNo ?? asset.id}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {asset.type}
                            </p>
                            {asset.flags.some((flag) =>
                              flag.startsWith('자산번호'),
                            ) && (
                              <p className="text-xs font-semibold text-amber-700">
                                {asset.flags.join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[220px] px-3 py-3.5">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">{location}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="font-semibold">{asset.user}</p>
                        <p className="text-xs text-muted-foreground">
                          {asset.title}
                        </p>
                      </td>
                      <td className="max-w-[230px] px-3 py-3.5">
                        <p className="truncate font-semibold">{asset.cpu}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          RAM {asset.ram} · SSD {asset.ssd}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-xs font-semibold">
                        {formatDate(
                          currentMovement(asset)?.startDate ??
                            asset.inDate ??
                            asset.outDate,
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <Status
                          location={location}
                          label={pcLocationGroup(location)}
                        />
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {asset.history.length +
                            movements.filter((m) => m.assetRef === asset.id)
                              .length}
                          건
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!visible.length && <EmptySearch />}
          </div>
          <Pager
            page={currentPage}
            pages={pageCount}
            count={filtered.length}
            visible={visible.length}
            onPage={setPage}
          />
        </section>
      </TabsContent>
    </Tabs>
  );
}

function VehicleView({
  assets,
  movements,
  onSelect,
  onAdd,
}: {
  assets: VehicleAsset[];
  movements: StoredMovement[];
  onSelect: (ref: string) => void;
  onAdd: () => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('current');
  const [inspectionFilter, setInspectionFilter] = useState('all');
  const [insuranceFilter, setInsuranceFilter] = useState('all');
  const [page, setPage] = useState(1);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const soon = new Date(today);
  soon.setDate(soon.getDate() + 60);
  const currentLocation = (asset: VehicleAsset) =>
    movements
      .filter((item) => item.assetRef === asset.registrationNo)
      .sort((a, b) =>
        (a.startDate ?? a.createdAt).localeCompare(b.startDate ?? b.createdAt),
      )
      .at(-1)?.location ?? asset.user;
  const inspectionState = (asset: VehicleAsset) => {
    if (!asset.inspectionExpiry) return 'unknown';
    const date = new Date(`${asset.inspectionExpiry}T00:00:00`);
    return date < today ? 'expired' : date <= soon ? 'soon' : 'ok';
  };
  const insuranceState = (asset: VehicleAsset) => {
    if (!asset.insuranceEnd) return 'unknown';
    const date = new Date(`${asset.insuranceEnd}T00:00:00`);
    return date < today ? 'expired' : date <= soon ? 'soon' : 'ok';
  };
  const current = assets.filter((asset) => asset.status === '운영 중');
  const archived = assets.filter((asset) => asset.status !== '운영 중');
  const premiumTotal = current.reduce(
    (sum, asset) => sum + (asset.insurancePremium ?? 0),
    0,
  );
  const expired = current.filter(
    (asset) => inspectionState(asset) === 'expired',
  ).length;
  const dueSoon = current.filter(
    (asset) => inspectionState(asset) === 'soon',
  ).length;
  const insuranceExpired = current.filter(
    (asset) => insuranceState(asset) === 'expired',
  ).length;
  const insuranceDueSoon = current.filter(
    (asset) => insuranceState(asset) === 'soon',
  ).length;
  const filtered = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('ko');
    return assets.filter((asset) => {
      const inspection = inspectionState(asset);
      const insurance = insuranceState(asset);
      return (
        (!keyword ||
          [
            asset.registrationNo,
            currentLocation(asset),
            asset.vehicleType,
            asset.insurer,
            asset.statusLabel,
          ].some((value) => value.toLocaleLowerCase('ko').includes(keyword))) &&
        (statusFilter === 'all' ||
          (statusFilter === 'current'
            ? asset.status === '운영 중'
            : asset.status !== '운영 중')) &&
        (inspectionFilter === 'all' || inspectionFilter === inspection) &&
        (insuranceFilter === 'all' || insuranceFilter === insurance)
      );
    });
  }, [
    assets,
    movements,
    search,
    statusFilter,
    inspectionFilter,
    insuranceFilter,
  ]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  function reset() {
    setPage(1);
  }
  function exportCsv() {
    const headers = [
      '차량번호',
      '사용자·현장',
      '차량 종류',
      '검사 만료일',
      '보험 시작일',
      '보험 종료일',
      '보험사',
      '보험료',
      '상태',
    ];
    const esc = (value: string | number | null) =>
      `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = filtered.map((asset) =>
      [
        asset.registrationNo,
        currentLocation(asset),
        asset.vehicleType,
        asset.inspectionExpiry,
        asset.insuranceStart,
        asset.insuranceEnd,
        asset.insurer,
        asset.insurancePremium,
        asset.statusLabel,
      ]
        .map(esc)
        .join(','),
    );
    const blob = new Blob([`\uFEFF${headers.join(',')}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '차량_자산현황.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <div className="mx-auto max-w-[1460px] p-4 sm:p-8">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-base font-extrabold text-primary">
            차량 전용 관리
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            차량 원장의 사용자·현장, 검사, 보험, 수리 정보를 별도 카테고리에서
            관리합니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAdd}>
            <Plus /> 차량 자산 추가
          </Button>
          <Button
            variant="outline"
            className="w-fit bg-white"
            onClick={exportCsv}
          >
            <Download /> 차량 목록 내보내기
          </Button>
        </div>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary
          icon={Car}
          label="운영 차량"
          value={String(current.length)}
          note={`처분·이전 이력 ${archived.length}대 별도 보관`}
          tone="green"
          unit="대"
        />
        <Summary
          icon={CalendarClock}
          label="검사 확인 필요"
          value={String(expired + dueSoon)}
          note={`30일 내 만료 ${expired} · 60일 내 ${dueSoon}`}
          tone="orange"
          unit="대"
        />
        <Summary
          icon={ShieldCheck}
          label="보험 확인 필요"
          value={String(insuranceExpired + insuranceDueSoon)}
          note={`기한 경과 ${insuranceExpired} · 60일 내 ${insuranceDueSoon}`}
          tone="red"
          unit="대"
        />
        <article className="summary-card summary-blue">
          <span className="summary-icon tone-blue">
            <ShieldCheck />
          </span>
          <div>
            <p className="text-[13px] font-bold text-muted-foreground">
              연 보험료 합계
            </p>
            <p className="mt-2 text-2xl font-black tracking-[-.04em]">
              {formatWon(premiumTotal)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              운영 차량 입력액 기준
            </p>
          </div>
        </article>
      </section>
      <section className="mt-6 overflow-hidden rounded-2xl border bg-card shadow-[0_10px_35px_rgba(31,91,190,.06)]">
        <div className="border-b px-5 py-4 sm:px-6">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-base font-black">차량 목록</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                차량번호를 누르면 보험·검사·수리 정보와 이동 이력을 볼 수
                있습니다.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative sm:w-[245px]">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    reset();
                  }}
                  className="h-9 bg-background pl-8"
                  placeholder="차량번호, 사용자, 차종 검색"
                />
              </div>
              <NativeSelect
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  reset();
                }}
              >
                <NativeSelectOption value="current">
                  운영 차량
                </NativeSelectOption>
                <NativeSelectOption value="archived">
                  처분·이전
                </NativeSelectOption>
                <NativeSelectOption value="all">전체 차량</NativeSelectOption>
              </NativeSelect>
              <NativeSelect
                value={inspectionFilter}
                onChange={(event) => {
                  setInspectionFilter(event.target.value);
                  reset();
                }}
              >
                <NativeSelectOption value="all">
                  모든 검사 상태
                </NativeSelectOption>
                <NativeSelectOption value="expired">
                  30일 내 만료
                </NativeSelectOption>
                <NativeSelectOption value="soon">
                  60일 내 만료
                </NativeSelectOption>
                <NativeSelectOption value="ok">검사 정상</NativeSelectOption>
                <NativeSelectOption value="unknown">미입력</NativeSelectOption>
              </NativeSelect>
              <NativeSelect
                value={insuranceFilter}
                onChange={(event) => {
                  setInsuranceFilter(event.target.value);
                  reset();
                }}
              >
                <NativeSelectOption value="all">
                  모든 보험 상태
                </NativeSelectOption>
                <NativeSelectOption value="expired">
                  보험 기한 경과
                </NativeSelectOption>
                <NativeSelectOption value="soon">
                  보험 60일 내 만료
                </NativeSelectOption>
                <NativeSelectOption value="ok">보험 정상</NativeSelectOption>
                <NativeSelectOption value="unknown">
                  보험 미입력
                </NativeSelectOption>
              </NativeSelect>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
            <span className="mr-1 text-[10px] font-black tracking-[.08em] text-muted-foreground">
              검사
            </span>
            <button
              type="button"
              className={`vehicle-alert-filter text-red-700 ${inspectionFilter === 'expired' ? 'vehicle-alert-filter-active' : 'border-red-200 bg-red-50'}`}
              onClick={() => {
                setInspectionFilter(
                  inspectionFilter === 'expired' ? 'all' : 'expired',
                );
                setStatusFilter('current');
                reset();
              }}
            >
              <CircleAlert className="size-3.5" />
              검사 30일 내 만료 <b>{expired}</b>
            </button>
            <button
              type="button"
              className={`vehicle-alert-filter text-amber-800 ${inspectionFilter === 'soon' ? 'vehicle-alert-filter-active' : 'border-amber-200 bg-amber-50'}`}
              onClick={() => {
                setInspectionFilter(
                  inspectionFilter === 'soon' ? 'all' : 'soon',
                );
                setStatusFilter('current');
                reset();
              }}
            >
              <Clock3 className="size-3.5" />
              검사 60일 내 만료 <b>{dueSoon}</b>
            </button>
            <button
              type="button"
              className={`vehicle-alert-filter text-emerald-700 ${inspectionFilter === 'ok' ? 'vehicle-alert-filter-active' : 'border-emerald-200 bg-emerald-50'}`}
              onClick={() => {
                setInspectionFilter(inspectionFilter === 'ok' ? 'all' : 'ok');
                setStatusFilter('current');
                reset();
              }}
            >
              <CheckCircle2 className="size-3.5" />
              검사 정상{' '}
              <b>
                {
                  current.filter((asset) => inspectionState(asset) === 'ok')
                    .length
                }
              </b>
            </button>
            <span className="ml-1 border-l pl-3 text-[10px] font-black tracking-[.08em] text-muted-foreground">
              보험
            </span>
            <button
              type="button"
              className={`vehicle-alert-filter text-red-700 ${insuranceFilter === 'expired' ? 'vehicle-alert-filter-active' : 'border-red-200 bg-red-50'}`}
              onClick={() => {
                setInsuranceFilter(
                  insuranceFilter === 'expired' ? 'all' : 'expired',
                );
                setStatusFilter('current');
                reset();
              }}
            >
              <CircleAlert className="size-3.5" />
              보험 기한 경과 <b>{insuranceExpired}</b>
            </button>
            <button
              type="button"
              className={`vehicle-alert-filter text-amber-800 ${insuranceFilter === 'soon' ? 'vehicle-alert-filter-active' : 'border-amber-200 bg-amber-50'}`}
              onClick={() => {
                setInsuranceFilter(insuranceFilter === 'soon' ? 'all' : 'soon');
                setStatusFilter('current');
                reset();
              }}
            >
              <Clock3 className="size-3.5" />
              보험 60일 내 만료 <b>{insuranceDueSoon}</b>
            </button>
            <button
              type="button"
              className={`vehicle-alert-filter text-slate-600 ${statusFilter === 'archived' ? 'vehicle-alert-filter-active' : 'border-slate-200 bg-slate-50'}`}
              onClick={() => {
                setStatusFilter(
                  statusFilter === 'archived' ? 'current' : 'archived',
                );
                setInspectionFilter('all');
                setInsuranceFilter('all');
                reset();
              }}
            >
              <Archive className="size-3.5" />
              처분·이전 <b>{archived.length}</b>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="bg-muted/55 text-xs font-bold text-muted-foreground">
              <tr>
                <th className="px-6 py-3">차량번호 / 상태</th>
                <th className="px-3 py-3">사용자·현장</th>
                <th className="px-3 py-3">차량 종류</th>
                <th className="px-3 py-3">검사 만료일</th>
                <th className="px-3 py-3">보험사 / 가입기간</th>
                <th className="px-3 py-3 text-right">보험료</th>
                <th className="px-6 py-3">이동 이력</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((asset) => {
                const inspection = inspectionState(asset);
                const insurance = insuranceState(asset);
                const moveCount = movements.filter(
                  (item) => item.assetRef === asset.registrationNo,
                ).length;
                return (
                  <tr
                    key={asset.registrationNo}
                    className={`cursor-pointer border-t transition hover:bg-muted/45 ${asset.status !== '운영 중' ? 'vehicle-row-archived' : inspection === 'expired' || insurance === 'expired' ? 'vehicle-row-expired' : inspection === 'soon' || insurance === 'soon' ? 'vehicle-row-soon' : ''}`}
                    onClick={() => onSelect(asset.registrationNo)}
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-xl bg-amber-50 text-amber-700">
                          <Car className="size-4" />
                        </span>
                        <div>
                          <p className="font-extrabold text-primary hover:underline">
                            {asset.registrationNo}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {asset.statusLabel}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[180px] px-3 py-3.5">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate">
                          {currentLocation(asset)}
                        </span>
                      </span>
                    </td>
                    <td className="max-w-[230px] px-3 py-3.5">
                      <p className="truncate font-semibold">
                        {asset.vehicleType}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          asset.modelYear && `${asset.modelYear}년식`,
                          asset.transmission,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="mb-1.5 text-xs font-bold">
                        {formatDate(asset.inspectionExpiry)}
                      </p>
                      <InspectionBadge state={inspection} />
                    </td>
                    <td className="max-w-[185px] px-3 py-3.5">
                      <p className="truncate font-semibold">
                        {asset.insurer || '-'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(asset.insuranceStart)} ~{' '}
                        {formatDate(asset.insuranceEnd)}
                      </p>
                      <div className="mt-1.5">
                        <InsuranceBadge state={insurance} />
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right text-xs font-bold">
                      {formatWon(asset.insurancePremium)}
                    </td>
                    <td className="px-6 py-3.5">
                      <VehicleStatusBadge asset={asset} />
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        메모{' '}
                        {
                          vehicleMemoHistory(asset.note, asset.repairHistory)
                            .length
                        }
                        건 · 추가 {moveCount}건
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!visible.length && <EmptySearch />}
        </div>
        <Pager
          page={currentPage}
          pages={pageCount}
          count={filtered.length}
          visible={visible.length}
          onPage={setPage}
        />
      </section>
    </div>
  );
}

function CategoryView({
  category,
  assets,
  onSelect,
  onAdd,
}: {
  category: Category;
  assets: CustomAsset[];
  onSelect: (ref: string) => void;
  onAdd: () => void;
}) {
  const [search, setSearch] = useState('');
  const filtered = assets.filter(
    (asset) =>
      !search ||
      [
        asset.managementNo,
        asset.name,
        asset.currentLocation ?? '',
        asset.manager ?? '',
        asset.specification ?? '',
      ].some((value) =>
        value.toLocaleLowerCase('ko').includes(search.toLocaleLowerCase('ko')),
      ),
  );
  const totalPrice = assets.reduce(
    (sum, asset) => sum + (asset.purchasePrice ?? 0),
    0,
  );
  const deployed = assets.filter(
    (asset) =>
      asset.status === '현장 배치' ||
      placeKind(asset.currentLocation ?? '') === 'site',
  ).length;
  return (
    <div className="mx-auto max-w-[1460px] p-4 sm:p-8">
      <div className="mb-6">
        <p className="text-base font-extrabold text-primary">
          {category.name} 전용 관리
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          다른 카테고리와 분리된 자산 목록과 현황입니다.
        </p>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary
          icon={category.kind === 'container' ? Container : Boxes}
          label={`${category.name} 전체`}
          value={String(assets.length)}
          note="이 카테고리에 등록된 자산"
          tone="green"
        />
        <Summary
          icon={Building2}
          label="현장 배치"
          value={String(deployed)}
          note="현재 외부 현장에 위치"
          tone="blue"
        />
        <Summary
          icon={PackageOpen}
          label="보관·대기"
          value={String(Math.max(0, assets.length - deployed))}
          note="본사 보관 또는 기타 상태"
          tone="violet"
        />
        <article className="summary-card">
          <span className="summary-icon tone-orange">
            <HardDrive />
          </span>
          <div>
            <p className="text-[13px] font-bold text-muted-foreground">
              총 구매 금액
            </p>
            <p className="mt-2 text-2xl font-black tracking-[-.04em]">
              {formatWon(totalPrice)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              구매금액 입력 기준
            </p>
          </div>
        </article>
      </section>
      <section className="mt-6 overflow-hidden rounded-2xl border bg-card shadow-[0_10px_35px_rgba(31,91,190,.06)]">
        <div className="flex flex-col justify-between gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-base font-black">{category.name} 자산 목록</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              관리번호를 누르면 세부내역과 이동 이력을 관리할 수 있습니다.
            </p>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 pl-8"
                placeholder="관리번호, 위치 검색"
              />
            </div>
            <Button onClick={onAdd}>
              <Plus />
              등록
            </Button>
          </div>
        </div>
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-muted/55 text-xs font-bold text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">관리번호 / 자산명</th>
                  <th className="px-3 py-3">현재 위치</th>
                  <th className="px-3 py-3">담당자</th>
                  <th className="px-3 py-3">규격·모델</th>
                  <th className="px-3 py-3">구매일</th>
                  <th className="px-6 py-3">상태</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((asset) => (
                  <tr
                    key={asset.id}
                    onClick={() => onSelect(asset.managementNo)}
                    className="cursor-pointer border-t transition hover:bg-muted/35"
                  >
                    <td className="px-6 py-4">
                      <p className="font-extrabold text-primary hover:underline">
                        {asset.managementNo}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {asset.name}
                      </p>
                    </td>
                    <td className="px-3 py-4 font-semibold">
                      {asset.currentLocation || '위치 미확인'}
                    </td>
                    <td className="px-3 py-4">{asset.manager || '미지정'}</td>
                    <td className="max-w-[220px] truncate px-3 py-4">
                      {asset.specification || '-'}
                    </td>
                    <td className="px-3 py-4">
                      {formatDate(asset.purchaseDate)}
                    </td>
                    <td className="px-6 py-4">
                      <Status
                        location={asset.currentLocation || ''}
                        label={asset.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid min-h-[360px] place-items-center px-6 text-center">
            <div>
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/8 text-primary">
                {category.kind === 'container' ? (
                  <Container className="size-7" />
                ) : (
                  <Boxes className="size-7" />
                )}
              </span>
              <h3 className="mt-4 text-base font-black">
                아직 등록된 {category.name} 자산이 없습니다
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-muted-foreground">
                이 카테고리의 관리번호, 구매정보, 현재 위치를 별도로 등록해
                관리하세요.
              </p>
              <Button className="mt-5" onClick={onAdd}>
                <Plus />첫 자산 등록하기
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function CategoryDialog({
  open,
  onOpenChange,
  onSaved,
  setMessage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (id: string) => Promise<void>;
  setMessage: (value: string) => void;
}) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'category', name }),
      });
      const data = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !data.id) throw new Error(data.error);
      setName('');
      onOpenChange(false);
      setMessage('새 카테고리를 만들었습니다.');
      await onSaved(data.id);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : '카테고리를 만들지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>새 자산 카테고리</DialogTitle>
            <DialogDescription>
              차량, 공구, 가구처럼 독립적으로 관리할 분류를 만듭니다.
            </DialogDescription>
          </DialogHeader>
          <label className="form-label mt-5">
            카테고리명
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 차량"
              className="mt-2 h-10"
              required
            />
          </label>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              취소
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? '저장 중…' : '카테고리 만들기'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssetDialog({
  open,
  onOpenChange,
  category,
  onSaved,
  setMessage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: Category;
  onSaved: () => Promise<void>;
  setMessage: (value: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'asset',
          categoryId: category.id,
          ...payload,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      event.currentTarget.reset();
      onOpenChange(false);
      setMessage(`${category.name} 자산을 등록했습니다.`);
      await onSaved();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : '자산을 등록하지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{category.name} 자산 등록</DialogTitle>
            <DialogDescription>
              이 카테고리만의 자산으로 별도 관리됩니다.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="관리번호 *"
              name="managementNo"
              placeholder={
                category.kind === 'container' ? 'CNT-001' : '관리번호'
              }
              required
            />
            <Field
              label="자산명 *"
              name="name"
              placeholder={
                category.kind === 'container'
                  ? '20FT 사무용 컨테이너'
                  : '자산명'
              }
              required
            />
            <Field
              label="규격·모델"
              name="specification"
              placeholder="규격 또는 모델명"
            />
            <Field label="구매일" name="purchaseDate" type="date" />
            <Field
              label="구매금액"
              name="purchasePrice"
              type="number"
              placeholder="원 단위"
            />
            <Field
              label="현재 위치"
              name="currentLocation"
              placeholder="본사 창고 또는 현장명"
            />
            <Field label="담당자" name="manager" placeholder="담당자명" />
            <label className="form-label">
              상태
              <NativeSelect name="status" className="mt-2 w-full">
                <NativeSelectOption value="보관 중">보관 중</NativeSelectOption>
                <NativeSelectOption value="현장 배치">
                  현장 배치
                </NativeSelectOption>
                <NativeSelectOption value="수리 중">수리 중</NativeSelectOption>
                <NativeSelectOption value="폐기">폐기</NativeSelectOption>
              </NativeSelect>
            </label>
            <label className="form-label sm:col-span-2">
              비고
              <textarea
                name="note"
                className="mt-2 min-h-20 w-full rounded-lg border bg-transparent p-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
                placeholder="관리 메모"
              />
            </label>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              취소
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? '저장 중…' : '자산 등록'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssetDetail({
  asset,
  open,
  onOpenChange,
  onMovementSaved,
  onVehicleSaved,
  onPcSaved,
  repairs,
  setMessage,
}: {
  asset: DetailAsset | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMovementSaved: () => Promise<void>;
  onVehicleSaved: (registrationNo: string) => Promise<void>;
  onPcSaved: () => Promise<void>;
  repairs: VehicleRepair[];
  setMessage: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(false);
  const [editingPc, setEditingPc] = useState(false);
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!asset) return;
    setSaving(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'movement',
          assetRef: asset.ref,
          ...Object.fromEntries(form.entries()),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      formElement.reset();
      setAdding(false);
      setMessage(`${asset.ref}의 새 위치와 이동일을 저장했습니다.`);
      await onMovementSaved();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : '이동 이력을 저장하지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(94vw,600px)] overflow-y-auto sm:max-w-[600px]">
        <SheetHeader className="border-b p-6 pr-14">
          <SheetTitle className="text-xl font-black tracking-tight">
            {asset?.pc?.managementNo ?? asset?.ref}
          </SheetTitle>
          <SheetDescription>
            {asset?.categoryName} · {asset?.name}
          </SheetDescription>
        </SheetHeader>
        {asset && (
          <div className="space-y-6 px-6 pb-8">
            <div
              className={`rounded-2xl border p-4 ${asset.categoryId === 'vehicle' ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`grid size-10 place-items-center rounded-xl ${asset.categoryId === 'vehicle' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}
                >
                  {asset.categoryId === 'vehicle' ? (
                    <Car className="size-5" />
                  ) : (
                    <MapPin className="size-5" />
                  )}
                </span>
                <div>
                  <p className="text-xs font-bold text-muted-foreground">
                    현재 위치
                  </p>
                  <p className="mt-1 text-base font-black">
                    {asset.currentLocation}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {asset.manager} · {asset.status}
                  </p>
                </div>
              </div>
            </div>
            {asset.pc && (
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50/45 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black">PC 정보 수정</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      사용자·위치·사양·관리 메모를 수정할 수 있습니다.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={editingPc ? 'outline' : 'default'}
                    disabled={saving}
                    onClick={() => setEditingPc((value) => !value)}
                  >
                    {editingPc ? <X /> : <Monitor />}
                    {editingPc ? '닫기' : '정보 수정'}
                  </Button>
                </div>
                {editingPc && (
                  <PcEditForm
                    pc={asset.pc}
                    currentLocation={asset.currentLocation}
                    onSaved={async () => {
                      setEditingPc(false);
                      await onPcSaved();
                    }}
                    setMessage={setMessage}
                    saving={saving}
                    setSaving={setSaving}
                  />
                )}
              </section>
            )}
            {asset.vehicle && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50/45 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black">차량 정보 수정</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      구매·검사·보험·수리 정보를 모두 수정할 수 있습니다.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={editingVehicle ? 'outline' : 'default'}
                    onClick={() => setEditingVehicle((value) => !value)}
                  >
                    {editingVehicle ? <X /> : <Car />}
                    {editingVehicle ? '닫기' : '정보 수정'}
                  </Button>
                </div>
                {editingVehicle && (
                  <VehicleEditForm
                    key={
                      asset.vehicle.sourceRegistrationNo ??
                      asset.vehicle.registrationNo
                    }
                    vehicle={asset.vehicle}
                    setSaving={setSaving}
                    saving={saving}
                    setMessage={setMessage}
                    onSaved={async (registrationNo) => {
                      setEditingVehicle(false);
                      await onVehicleSaved(registrationNo);
                    }}
                  />
                )}
              </section>
            )}
            <section className="rounded-2xl border border-primary/20 bg-primary/[.035] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black">다른 위치로 이동</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    새 위치와 날짜를 이동 이력에 추가합니다.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={adding ? 'outline' : 'default'}
                  onClick={() => setAdding((value) => !value)}
                >
                  {adding ? <X /> : <Truck />}
                  {adding ? '닫기' : '이동 등록'}
                </Button>
              </div>
              {adding && (
                <form
                  onSubmit={submit}
                  className="mt-4 grid gap-3 border-t border-primary/10 pt-4 sm:grid-cols-2"
                >
                  <Field
                    label="이동할 위치 *"
                    name="location"
                    placeholder="현장명 또는 보관 장소"
                    required
                  />
                  <Field
                    label="이동일 *"
                    name="startDate"
                    type="date"
                    required
                  />
                  <Field label="종료일 (선택)" name="endDate" type="date" />
                  <Field
                    label="이동 메모"
                    name="note"
                    placeholder="담당자, 이동 사유 등"
                  />
                  <div className="sm:col-span-2">
                    <Button type="submit" className="w-full" disabled={saving}>
                      {saving ? '저장 중…' : '위치 및 날짜 저장'}
                    </Button>
                  </div>
                </form>
              )}
            </section>
            <section>
              <h3 className="section-label">자산 정보</h3>
              <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border">
                <Spec label="자산명" value={asset.name} />
                <Spec label="카테고리" value={asset.categoryName} />
                {asset.pc ? (
                  <>
                    <Spec label="CPU" value={asset.pc.cpu} />
                    <Spec label="램 (RAM)" value={asset.pc.ram} />
                    <Spec label="SSD" value={asset.pc.ssd} />
                    <Spec label="하드디스크 (HDD)" value={asset.pc.hdd} />
                    <Spec label="그래픽 (GPU)" value={asset.pc.gpu} />
                  </>
                ) : (
                  <Spec label="규격·사양" value={asset.specification} />
                )}
                <Spec label="담당자" value={asset.manager} />
                <Spec label="구매일" value={formatDate(asset.purchaseDate)} />
                <Spec label="구매금액" value={formatWon(asset.purchasePrice)} />
              </div>
            </section>
            {asset.vehicle && (
              <section>
                <h3 className="section-label">차량 검사 정보</h3>
                <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border">
                  <Spec
                    label="검사 유효기간"
                    value={`${formatDate(asset.vehicle.inspectionDate ?? null)} ~ ${formatDate(asset.vehicle.inspectionExpiry)}`}
                  />
                  <Spec
                    label="검사 만료일"
                    value={formatDate(asset.vehicle.inspectionExpiry)}
                  />
                </div>
                <VehicleInsuranceTable vehicles={[asset.vehicle]} compact />
              </section>
            )}
            {(asset.note || asset.warning) && (
              <section>
                <h3 className="section-label">관리 메모</h3>
                <div className="mt-3 rounded-2xl border bg-muted/35 p-4 text-xs leading-relaxed">
                  {asset.warning && (
                    <p className="mb-2 flex gap-2 font-bold text-red-700">
                      <AlertTriangle className="size-3.5" />
                      {asset.warning}
                    </p>
                  )}
                  <p className="whitespace-pre-line">{asset.note}</p>
                </div>
              </section>
            )}
            {asset.vehicle && (
              <VehicleRepairPanel
                key={
                  asset.vehicle.sourceRegistrationNo ??
                  asset.vehicle.registrationNo
                }
                assetRef={
                  asset.vehicle.sourceRegistrationNo ??
                  asset.vehicle.registrationNo
                }
                sourceText={asset.vehicle.repairHistory}
                records={repairs}
                onSaved={onMovementSaved}
              />
            )}
            <section>
              <div className="flex items-center justify-between">
                <h3 className="section-label">전체 이동 이력</h3>
                <span className="text-[11px] font-bold text-muted-foreground">
                  총 {asset.history.length}건
                </span>
              </div>
              {asset.pc && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  원장 순서로 표시합니다. 입고·출고일과 실사 상태를 함께
                  보존하며, 확인일은 실제 이동일과 구분합니다. 물음표가 있는
                  날짜는 원본의 불확실한 기록입니다.
                </p>
              )}
              {asset.vehicle && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  관리 메모의 이동 기록과 등록한 이력을 함께 표시합니다. 연·월만
                  적힌 날짜는 일자 미기재로 구분하며, 현재 원장의 사용자·현장은
                  이동일을 만들지 않고 별도 표시합니다.
                </p>
              )}
              {asset.history.length ? (
                <div className="mt-4">
                  {[...asset.history].reverse().map((item, index) => (
                    <div
                      key={`${item.location}-${item.startDate}-${index}`}
                      className="relative flex gap-4 pb-5 last:pb-0"
                    >
                      <div className="relative flex w-5 justify-center">
                        <span
                          className={`z-10 mt-1.5 size-2.5 rounded-full border-2 border-white ${index === 0 ? 'bg-emerald-500 ring-4 ring-emerald-50' : 'bg-slate-300'}`}
                        />
                        {index < asset.history.length - 1 && (
                          <span className="absolute bottom-0 top-3 w-px bg-border" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-extrabold">
                            {item.location}
                          </p>
                          {index === 0 &&
                            item.current !== false &&
                            !item.endDate &&
                            !item.endDateText &&
                            !/미확인|확인 필요|분실|매각/.test(
                              asset.currentLocation,
                            ) && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                                현재
                              </span>
                            )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {asset.pc
                            ? '입고'
                            : asset.vehicle
                              ? '이동일'
                              : '시작'}{' '}
                          {item.startDateText ??
                            (item.startDate
                              ? formatDate(item.startDate)
                              : asset.vehicle
                                ? '미기재'
                                : '이동일 미기재')}{' '}
                          · {asset.pc ? '출고' : '종료'}{' '}
                          {item.endDateText ?? formatDate(item.endDate)}
                        </p>
                        {item.observations?.map((record) => (
                          <p
                            key={`${record.date}-${record.label}`}
                            className="mt-1 text-xs text-blue-700"
                          >
                            {record.label}: {formatDate(record.date)}
                          </p>
                        ))}
                        {(item.kind || item.source) && (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {[item.kind, item.source]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                        {item.manager && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <UserRound className="size-3" />
                            {item.manager}
                          </p>
                        )}
                        {item.note && (
                          <p className="mt-2 whitespace-pre-line rounded-lg bg-muted/50 px-2.5 py-2 text-xs text-muted-foreground">
                            {item.note}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">
                  아직 이동 이력이 없습니다.
                </div>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AssetRegistrationSheet({
  kind,
  onOpenChange,
  onSaved,
  setMessage,
}: {
  kind: 'pc' | 'vehicle' | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (ref: string) => Promise<void>;
  setMessage: (value: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const emptyPc: PcAsset = {
    id: '',
    managementNo: '',
    location: '',
    user: '',
    title: '',
    type: 'PC',
    cpu: '',
    gpu: '',
    ram: '',
    ssd: '',
    hdd: '',
    inDate: null,
    outDate: null,
    purchaseDate: null,
    note: '',
    failure: '',
    flags: [],
    history: [],
  };
  const emptyVehicle: VehicleAsset = {
    registrationNo: '',
    user: '',
    completionDate: '',
    vehicleType: '',
    inspectionPeriod: '',
    inspectionDate: null,
    inspectionExpiry: null,
    useStartDate: null,
    useStartText: '',
    insuranceStart: null,
    insuranceEnd: null,
    insurer: '',
    emergencyCoverage: '',
    emergencyPhone: '',
    driverScope: '',
    transmission: '',
    vehicleValueManwon: null,
    insurancePremium: null,
    note: '',
    repairHistory: '',
    modelYear: '',
    equipment: '',
    status: '운영 중',
    statusLabel: '운영 중',
  };
  return (
    <Sheet
      open={Boolean(kind)}
      onOpenChange={(open) => !saving && onOpenChange(open)}
    >
      <SheetContent className="w-[min(94vw,600px)] overflow-y-auto sm:max-w-[600px]">
        <SheetHeader className="border-b p-6 pr-14">
          <SheetTitle>
            {kind === 'vehicle' ? '차량' : 'PC'} 자산 추가
          </SheetTitle>
          <SheetDescription>
            별표(*) 항목을 입력해 등록하세요. 최초 배치일은 실제 날짜를 아는
            경우 입력해 주세요.
          </SheetDescription>
        </SheetHeader>
        <div className="px-6 pb-8">
          {kind === 'pc' && (
            <PcEditForm
              key="new-pc"
              creating
              pc={emptyPc}
              currentLocation=""
              saving={saving}
              setSaving={setSaving}
              setMessage={setMessage}
              onSaved={async (ref) => {
                if (ref) await onSaved(ref);
              }}
            />
          )}
          {kind === 'vehicle' && (
            <VehicleEditForm
              key="new-vehicle"
              creating
              vehicle={emptyVehicle}
              saving={saving}
              setSaving={setSaving}
              setMessage={setMessage}
              onSaved={onSaved}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PcEditForm({
  pc,
  currentLocation,
  saving,
  setSaving,
  onSaved,
  setMessage,
  creating = false,
}: {
  pc: PcAsset;
  currentLocation: string;
  saving: boolean;
  setSaving: (value: boolean) => void;
  onSaved: (sourceId?: string) => Promise<void>;
  setMessage: (value: string) => void;
  creating?: boolean;
}) {
  const [location, setLocation] = useState(currentLocation);
  const [error, setError] = useState('');
  const locationChanged = !creating && location.trim() !== currentLocation;
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const {
      location: editedLocation,
      locationDate,
      placementDate,
      ...pcInfo
    } = form;
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: creating ? 'pcCreate' : 'pc',
          sourceId: pc.id,
          pc: pcInfo,
          location: editedLocation,
          locationDate,
          placementDate,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        managementNo?: string;
        sourceId?: string;
      };
      if (!response.ok)
        throw new Error(data.error || 'PC 정보를 저장하지 못했습니다.');
      setMessage(
        `${data.managementNo} PC ${creating ? '자산을 등록' : '정보를 수정'}했습니다.${locationChanged ? ' 위치 변경은 전체 이동 이력에 함께 저장했습니다.' : ''}`,
      );
      await onSaved(data.sourceId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'PC 정보를 저장하지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={submit} className="mt-4 border-t border-emerald-200 pt-4">
      <fieldset disabled={saving} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Field
          label="관리번호 *"
          name="managementNo"
          defaultValue={pc.managementNo ?? pc.id}
          maxLength={60}
          required
        />
        <label className="form-label" htmlFor="pc-type">
          장비 구분 *
          <NativeSelect
            id="pc-type"
            name="type"
            defaultValue={pc.type}
            required
            className="mt-2 w-full"
          >
            <NativeSelectOption value="PC">PC</NativeSelectOption>
            <NativeSelectOption value="데스크탑">데스크탑</NativeSelectOption>
            <NativeSelectOption value="노트북">노트북</NativeSelectOption>
          </NativeSelect>
        </label>
        <Field
          label="사용자"
          name="user"
          defaultValue={pc.user}
          maxLength={120}
        />
        <Field
          label="직급·직책"
          name="title"
          defaultValue={pc.title}
          maxLength={120}
        />
        <Field
          label="현재 위치 *"
          name="location"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          maxLength={120}
          required
        />
        <Field
          label="구매일"
          name="purchaseDate"
          type="date"
          defaultValue={pc.purchaseDate ?? ''}
        />
        {creating && (
          <Field label="최초 배치일 (선택)" name="placementDate" type="date" />
        )}
        {locationChanged && (
          <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
            <Field
              label="위치 변경일 *"
              name="locationDate"
              type="date"
              required
            />
            <p className="mt-2 text-xs text-muted-foreground">
              입력한 날짜와 새 위치를 전체 이동 이력에 함께 저장합니다.
            </p>
          </div>
        )}
        <Field label="CPU" name="cpu" defaultValue={pc.cpu} maxLength={240} />
        <Field
          label="램 (RAM)"
          name="ram"
          defaultValue={pc.ram}
          maxLength={120}
        />
        <Field label="SSD" name="ssd" defaultValue={pc.ssd} maxLength={120} />
        <Field
          label="하드디스크 (HDD)"
          name="hdd"
          defaultValue={pc.hdd}
          maxLength={120}
        />
        <Field
          label="그래픽 (GPU)"
          name="gpu"
          defaultValue={pc.gpu}
          maxLength={240}
        />
        <TextAreaField label="관리 메모" name="note" defaultValue={pc.note} />
        <TextAreaField
          label="고장·주의사항"
          name="failure"
          defaultValue={pc.failure}
        />
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700 sm:col-span-2"
          >
            {error}
          </p>
        )}
        <Button
          type="submit"
          className="w-full sm:col-span-2"
          disabled={saving}
        >
          {saving ? '저장 중…' : creating ? 'PC 자산 등록' : 'PC 정보 저장'}
        </Button>
      </fieldset>
    </form>
  );
}

function VehicleEditForm({
  vehicle,
  saving,
  setSaving,
  onSaved,
  setMessage,
  creating = false,
}: {
  vehicle: VehicleAsset;
  saving: boolean;
  setSaving: (value: boolean) => void;
  onSaved: (registrationNo: string) => Promise<void>;
  setMessage: (value: string) => void;
  creating?: boolean;
}) {
  const [error, setError] = useState('');
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const edited = Object.fromEntries(form.entries());
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: creating ? 'vehicleCreate' : 'vehicle',
          sourceRegistrationNo:
            vehicle.sourceRegistrationNo ?? vehicle.registrationNo,
          previousRegistrationNo: vehicle.registrationNo,
          vehicle: edited,
          placementDate: edited.placementDate,
        }),
      });
      const data = (await response.json()) as {
        registrationNo?: string;
        error?: string;
      };
      if (!response.ok || !data.registrationNo) throw new Error(data.error);
      setMessage(
        `${data.registrationNo} 차량 ${creating ? '자산을 등록' : '정보를 수정'}했습니다.`,
      );
      await onSaved(data.registrationNo);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : '차량 정보를 저장하지 못했습니다.',
      );
      setMessage(
        error instanceof Error
          ? error.message
          : '차량 정보를 수정하지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className="mt-4 grid gap-3 border-t border-amber-200 pt-4 sm:grid-cols-2"
    >
      <fieldset disabled={saving} className="contents">
        <Field
          label="차량번호 *"
          name="registrationNo"
          defaultValue={vehicle.registrationNo}
          required
        />
        <Field
          label="사용자·기본 위치"
          name="user"
          defaultValue={vehicle.user}
        />
        {creating && (
          <Field label="최초 배치일 (선택)" name="placementDate" type="date" />
        )}
        <Field
          label="차량 종류 *"
          name="vehicleType"
          defaultValue={vehicle.vehicleType}
          required
        />
        <Field
          label="준공일"
          name="completionDate"
          defaultValue={vehicle.completionDate}
        />
        <Field label="연식" name="modelYear" defaultValue={vehicle.modelYear} />
        <Field
          label="변속기"
          name="transmission"
          defaultValue={vehicle.transmission}
        />
        <Field
          label="최초 구매일"
          name="useStartDate"
          type="date"
          defaultValue={vehicle.useStartDate ?? ''}
        />
        <Field
          label="최초 차량 구매가격"
          name="purchasePrice"
          type="number"
          min="0"
          defaultValue={vehicle.purchasePrice ?? ''}
          placeholder="원 단위"
        />
        <Field
          label="구매·사용 시작 메모"
          name="useStartText"
          defaultValue={vehicle.useStartText}
        />
        <Field
          label="검사일"
          name="inspectionDate"
          type="date"
          defaultValue={
            vehicle.inspectionDate ??
            periodStart(vehicle.inspectionPeriod) ??
            ''
          }
        />
        <Field
          label="검사 만료일"
          name="inspectionExpiry"
          type="date"
          defaultValue={vehicle.inspectionExpiry ?? ''}
        />
        <Field
          label="보험 가입 시작일"
          name="insuranceStart"
          type="date"
          defaultValue={vehicle.insuranceStart ?? ''}
        />
        <Field
          label="보험 가입 종료일"
          name="insuranceEnd"
          type="date"
          defaultValue={vehicle.insuranceEnd ?? ''}
        />
        <Field label="보험사" name="insurer" defaultValue={vehicle.insurer} />
        <Field
          label="보험료"
          name="insurancePremium"
          type="number"
          min="0"
          defaultValue={vehicle.insurancePremium ?? ''}
          placeholder="원 단위"
        />
        <Field
          label="긴급출동 가입 상태"
          name="emergencyCoverage"
          defaultValue={vehicle.emergencyCoverage}
        />
        <Field
          label="긴급출동 연락처"
          name="emergencyPhone"
          defaultValue={vehicle.emergencyPhone}
        />
        <Field
          label="운전자 범위"
          name="driverScope"
          defaultValue={vehicle.driverScope}
        />
        <Field
          label="차량가액"
          name="vehicleValueManwon"
          type="number"
          min="0"
          defaultValue={vehicle.vehicleValueManwon ?? ''}
          placeholder="만원 단위"
        />
        <Field
          label="장착품·부속품"
          name="equipment"
          defaultValue={vehicle.equipment}
        />
        <label className="form-label">
          관리 상태
          <NativeSelect
            name="status"
            defaultValue={vehicle.status}
            className="mt-2 w-full"
          >
            <NativeSelectOption value="운영 중">운영 중</NativeSelectOption>
            <NativeSelectOption value="처분·이전">처분·이전</NativeSelectOption>
          </NativeSelect>
        </label>
        <Field
          label="상태 설명"
          name="statusLabel"
          defaultValue={vehicle.statusLabel}
          placeholder="예: 운영 중, 매각, 폐차"
        />
        <TextAreaField
          label="관리 메모"
          name="note"
          defaultValue={vehicle.note}
        />
        <TextAreaField
          label="기존 수리 메모 (원장)"
          name="repairHistory"
          defaultValue={vehicle.repairHistory}
        />
        <div className="sm:col-span-2">
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700"
            >
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving
              ? '저장 중…'
              : creating
                ? '차량 자산 등록'
                : '차량 정보 저장'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & React.ComponentProps<typeof Input>) {
  return (
    <label className="form-label">
      {label}
      <Input name={name} className="mt-2 h-10" {...props} />
    </label>
  );
}
function TextAreaField({
  label,
  name,
  defaultValue,
}: {
  label: string;
  name: string;
  defaultValue: string;
}) {
  return (
    <label className="form-label sm:col-span-2">
      {label}
      <textarea
        name={name}
        defaultValue={defaultValue}
        className="mt-2 min-h-24 w-full rounded-lg border bg-white p-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
      />
    </label>
  );
}
function Summary({
  icon: Icon,
  label,
  value,
  note,
  tone,
  unit = '개',
}: {
  icon: typeof Box;
  label: string;
  value: string;
  note: string;
  tone: string;
  unit?: string;
}) {
  return (
    <article className={`summary-card summary-${tone}`}>
      <span className={`summary-icon tone-${tone}`}>
        <Icon />
      </span>
      <div>
        <p className="text-[13px] font-bold text-muted-foreground">{label}</p>
        <p className="mt-2 text-[30px] font-black tracking-[-.05em]">
          {value}
          <span className="ml-1 text-[13px] font-bold">{unit}</span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{note}</p>
      </div>
    </article>
  );
}

function InspectionBadge({ state }: { state: string }) {
  const config =
    state === 'expired'
      ? ['status-danger', '30일 내 만료']
      : state === 'soon'
        ? ['status-warning', '60일 내 만료']
        : state === 'ok'
          ? ['status-ok', '검사 정상']
          : ['status-unknown', '미입력'];
  return (
    <span className={`status ${config[0]}`}>
      <i />
      {config[1]}
    </span>
  );
}

function InsuranceBadge({ state }: { state: string }) {
  const config =
    state === 'expired'
      ? ['status-danger', '보험 기한 경과']
      : state === 'soon'
        ? ['status-warning', '보험 60일 내 만료']
        : state === 'ok'
          ? ['status-ok', '보험 정상']
          : ['status-unknown', '보험 미입력'];
  return (
    <span className={`status ${config[0]}`}>
      <i />
      {config[1]}
    </span>
  );
}

function VehicleStatusBadge({ asset }: { asset: VehicleAsset }) {
  return (
    <span
      className={`status ${asset.status === '운영 중' ? 'status-active' : 'status-archived'}`}
    >
      <i />
      {asset.statusLabel}
    </span>
  );
}

function Status({ location, label }: { location: string; label?: string }) {
  const kind = placeKind(location);
  return (
    <span
      className={`status ${kind === 'site' ? 'status-active' : kind === 'office' ? 'status-idle' : 'status-unknown'}`}
    >
      <i />
      {label ??
        (kind === 'site'
          ? '현장 배치'
          : kind === 'office'
            ? '본사 보유'
            : '확인 필요')}
    </span>
  );
}
function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card p-3">
      <p className="text-[11px] font-bold text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-[13px] font-extrabold" title={value}>
        {value || '-'}
      </p>
    </div>
  );
}
function EmptySearch() {
  return (
    <div className="grid min-h-60 place-items-center text-center">
      <div>
        <Search className="mx-auto size-7 text-muted-foreground" />
        <p className="mt-3 font-bold">검색 결과가 없습니다</p>
        <p className="mt-1 text-xs text-muted-foreground">
          다른 검색어나 필터를 선택해 보세요.
        </p>
      </div>
    </div>
  );
}
function Pager({
  page,
  pages,
  count,
  visible,
  onPage,
}: {
  page: number;
  pages: number;
  count: number;
  visible: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-between border-t px-5 py-3 sm:px-6">
      <p className="text-xs text-muted-foreground">
        총 <b className="text-foreground">{count}</b>개 · 현재 {visible}개 표시
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon-sm"
          disabled={page === 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft />
        </Button>
        <span className="min-w-20 text-center text-xs font-bold">
          {page} / {pages}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          disabled={page === pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
