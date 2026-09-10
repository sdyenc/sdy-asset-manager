'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle, Box, Building2, ChevronLeft, ChevronRight,
  CircleAlert, Download, HardDrive, Laptop, LayoutDashboard, MapPin, Menu,
  Monitor, Search, Settings2, Truck, UserRound, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

type HistoryItem = { location: string; user: string; inDate: string | null; outDate: string | null; note: string };
type Asset = {
  id: string; location: string; user: string; title: string; type: string; cpu: string; gpu: string;
  ram: string; ssd: string; hdd: string; inDate: string | null; outDate: string | null;
  purchaseDate: string | null; note: string; failure: string; flags: string[]; history: HistoryItem[];
};

const PAGE_SIZE = 12;

function placeKind(asset: Asset) {
  if (asset.location === '위치 미확인') return 'unknown';
  if (/본사|창고|임원|총무|구매|설계|안전|회의실|식당/.test(asset.location)) return 'office';
  return 'site';
}

function assetKind(asset: Asset) {
  if (asset.type === '노트북') return 'laptop';
  if (asset.type === 'PC' || asset.type === '데스크탑') return 'pc';
  return 'unknown';
}

function formatDate(value: string | null) {
  if (!value) return '-';
  return value.replaceAll('-', '. ');
}

export default function AssetDashboard({ initialAssets }: { initialAssets: Asset[] }) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [placeFilter, setPlaceFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const stats = useMemo(() => {
    const notebook = initialAssets.filter((asset) => assetKind(asset) === 'laptop').length;
    const pc = initialAssets.filter((asset) => assetKind(asset) === 'pc').length;
    const unknown = initialAssets.filter((asset) => placeKind(asset) === 'unknown').length;
    const site = initialAssets.filter((asset) => placeKind(asset) === 'site').length;
    const office = initialAssets.filter((asset) => placeKind(asset) === 'office').length;
    const issues = initialAssets.filter((asset) => asset.failure || asset.flags.some((flag) => /불가|비정상|확인 필요/.test(flag))).length;
    return { notebook, pc, unknown, site, office, issues };
  }, [initialAssets]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('ko');
    return initialAssets.filter((asset) => {
      const matchesSearch = !keyword || [asset.id, asset.location, asset.user, asset.title, asset.type, asset.cpu, asset.gpu, asset.note]
        .some((value) => value.toLocaleLowerCase('ko').includes(keyword));
      const matchesType = typeFilter === 'all' || assetKind(asset) === typeFilter;
      const matchesPlace = placeFilter === 'all' || placeKind(asset) === placeFilter;
      return matchesSearch && matchesType && matchesPlace;
    });
  }, [initialAssets, search, typeFilter, placeFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const locationRows = useMemo(() => {
    const counts = new Map<string, number>();
    initialAssets.forEach((asset) => counts.set(asset.location, (counts.get(asset.location) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [initialAssets]);

  const recentMoves = useMemo(() => initialAssets
    .filter((asset) => asset.history.length > 1)
    .flatMap((asset) => asset.history.slice(-1).map((history) => ({ asset, history })))
    .filter(({ history }) => history.inDate || history.outDate)
    .sort((a, b) => (b.history.inDate ?? b.history.outDate ?? '').localeCompare(a.history.inDate ?? a.history.outDate ?? ''))
    .slice(0, 4), [initialAssets]);

  function resetPage() { setPage(1); }
  function exportCsv() {
    const headers = ['관리번호', '구분', '현재 위치', '사용자', '직책', 'CPU', 'GPU', 'RAM', 'SSD', 'HDD', '입고일', '출고일', '비고'];
    const escape = (value: string | null) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = filtered.map((asset) => [asset.id, asset.type, asset.location, asset.user, asset.title, asset.cpu, asset.gpu, asset.ram, asset.ssd, asset.hdd, asset.inDate, asset.outDate, asset.note].map(escape).join(','));
    const blob = new Blob([`\uFEFF${headers.join(',')}\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'PC_자산현황.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Sidebar open={mobileMenu} onClose={() => setMobileMenu(false)} />
      <section className="lg:pl-[226px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b bg-background/90 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="메뉴 열기" onClick={() => setMobileMenu(true)}><Menu /></Button>
            <div><p className="hidden text-[11px] font-bold text-muted-foreground sm:block">2026년 9월 10일 기준</p><h1 className="text-lg font-black tracking-[-.035em] sm:text-xl">PC 자산 현황</h1></div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="hidden h-9 bg-white sm:flex" onClick={exportCsv}><Download /> 내보내기</Button>
            <Button className="h-9" onClick={() => document.querySelector<HTMLInputElement>('#asset-search')?.focus()}><Search /> 자산 찾기</Button>
          </div>
        </header>

        <div className="mx-auto max-w-[1460px] p-4 sm:p-8">
          <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div><p className="text-sm font-extrabold text-primary">엑셀 원본을 한눈에</p><p className="mt-1 text-sm text-muted-foreground">동일 관리번호의 여러 행을 이동 이력으로 묶고, 가장 최근 행을 현재 위치로 표시했습니다.</p></div>
            <span className="w-fit rounded-full border bg-white px-3 py-1.5 text-[11px] font-bold text-muted-foreground"><span className="mr-1.5 inline-block size-1.5 rounded-full bg-emerald-500" />원본 845건 반영 완료</span>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="PC 자산 요약">
            <Summary icon={Box} label="전체 관리 자산" value={String(initialAssets.length)} note={`PC·데스크탑 ${stats.pc} · 노트북 ${stats.notebook}`} tone="green" />
            <Summary icon={Building2} label="현장 배치 추정" value={String(stats.site)} note="본사 외 현장·법인·사무소" tone="blue" />
            <Summary icon={HardDrive} label="본사 보유 추정" value={String(stats.office)} note="본사·창고·사내 부서" tone="violet" />
            <Summary icon={CircleAlert} label="위치 확인 필요" value={String(stats.unknown)} note={`상태 점검 필요 ${stats.issues}개`} tone="orange" />
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_340px]">
            <section id="assets" className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-[0_10px_35px_rgba(22,49,44,.04)]">
              <div className="border-b px-5 py-4 sm:px-6">
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div><h2 className="text-[15px] font-black">전체 PC 자산</h2><p className="mt-0.5 text-xs text-muted-foreground">행을 누르면 사양과 이동 이력을 볼 수 있습니다.</p></div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative min-w-0 sm:w-[250px]"><Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input id="asset-search" value={search} onChange={(event) => { setSearch(event.target.value); resetPage(); }} className="h-9 bg-background pl-8" placeholder="관리번호, 현장, 사용자 검색" />{search && <button onClick={() => { setSearch(''); resetPage(); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label="검색어 지우기"><X className="size-3.5" /></button>}</div>
                    <NativeSelect className="w-full sm:w-auto" aria-label="자산 구분" value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); resetPage(); }}><NativeSelectOption value="all">모든 장비</NativeSelectOption><NativeSelectOption value="pc">PC·데스크탑</NativeSelectOption><NativeSelectOption value="laptop">노트북</NativeSelectOption><NativeSelectOption value="unknown">미분류</NativeSelectOption></NativeSelect>
                    <NativeSelect className="w-full sm:w-auto" aria-label="위치 구분" value={placeFilter} onChange={(event) => { setPlaceFilter(event.target.value); resetPage(); }}><NativeSelectOption value="all">모든 위치</NativeSelectOption><NativeSelectOption value="site">현장 배치</NativeSelectOption><NativeSelectOption value="office">본사 보유</NativeSelectOption><NativeSelectOption value="unknown">위치 미확인</NativeSelectOption></NativeSelect>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-muted/55 text-[11px] font-bold text-muted-foreground"><tr><th className="px-6 py-3">관리번호 / 구분</th><th className="px-3 py-3">현재 위치</th><th className="px-3 py-3">사용자</th><th className="px-3 py-3">주요 사양</th><th className="px-3 py-3">최근 일자</th><th className="px-6 py-3">이력</th></tr></thead>
                  <tbody>{visible.map((asset) => <AssetRow key={asset.id} asset={asset} onSelect={() => setSelected(asset)} />)}</tbody>
                </table>
                {visible.length === 0 && <div className="grid min-h-64 place-items-center px-6 text-center"><div><Search className="mx-auto size-7 text-muted-foreground" /><p className="mt-3 font-bold">검색 결과가 없습니다</p><p className="mt-1 text-xs text-muted-foreground">다른 관리번호, 현장명 또는 사용자명을 입력해 보세요.</p></div></div>}
              </div>
              <div className="flex flex-col gap-3 border-t px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-xs text-muted-foreground">총 <b className="text-foreground">{filtered.length}</b>개 중 {visible.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)}개</p>
                <div className="flex items-center gap-1"><Button variant="outline" size="icon-sm" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="이전 페이지"><ChevronLeft /></Button><span className="min-w-20 text-center text-xs font-bold">{currentPage} / {pageCount}</span><Button variant="outline" size="icon-sm" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="다음 페이지"><ChevronRight /></Button></div>
              </div>
            </section>

            <aside className="space-y-6">
              <section id="locations" className="rounded-2xl bg-[#173f39] p-5 text-white shadow-[0_16px_40px_rgba(23,63,57,.16)]">
                <div className="flex items-start justify-between"><div><p className="text-[10px] font-bold tracking-[.12em] text-emerald-200/80">TOP LOCATIONS</p><h2 className="mt-1 text-base font-black">현재 위치 분포</h2></div><MapPin className="size-5 text-emerald-200" /></div>
                <div className="mt-5 flex items-center gap-5 rounded-2xl bg-white/[.06] p-4">
                  <div className="location-donut relative grid size-24 shrink-0 place-items-center rounded-full"><span className="grid size-16 place-items-center rounded-full bg-[#173f39] text-center"><b className="text-lg leading-none">{initialAssets.length}</b><small className="mt-0.5 text-[9px] text-white/55">전체</small></span></div>
                  <div className="space-y-2.5 text-[11px]"><Legend color="bg-emerald-300" label="현장" value={stats.site} /><Legend color="bg-sky-300" label="본사" value={stats.office} /><Legend color="bg-amber-300" label="미확인" value={stats.unknown} /></div>
                </div>
                <div className="mt-5 space-y-3">{locationRows.map(([location, count], index) => <div key={location} className="flex items-center text-xs"><span className="mr-2 grid size-5 place-items-center rounded-md bg-white/10 text-[9px] font-bold">{index + 1}</span><span className="min-w-0 flex-1 truncate text-white/75">{location}</span><b>{count}개</b></div>)}</div>
              </section>

              <section id="moves" className="rounded-2xl border bg-card p-5 shadow-[0_10px_35px_rgba(22,49,44,.04)]">
                <div className="flex items-center justify-between"><div><h2 className="text-[15px] font-black">최근 이동</h2><p className="mt-0.5 text-xs text-muted-foreground">입·출고 최신 기록</p></div><Truck className="size-4 text-primary" /></div>
                <div className="mt-4 space-y-1">{recentMoves.map(({ asset, history }) => <button key={`${asset.id}-${history.inDate}-${history.location}`} onClick={() => setSelected(asset)} className="flex w-full gap-3 rounded-xl p-2.5 text-left transition hover:bg-muted"><span className="mt-1 size-2 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-50" /><div className="min-w-0"><p className="text-xs font-extrabold">{asset.id}</p><p className="mt-0.5 truncate text-[11px] text-muted-foreground">{history.location}</p><p className="mt-1 text-[10px] font-semibold text-primary">{formatDate(history.inDate ?? history.outDate)}</p></div></button>)}</div>
              </section>
            </aside>
          </div>
        </div>
      </section>

      <AssetDetail asset={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </main>
  );
}

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <><div className={`fixed inset-0 z-30 bg-black/20 backdrop-blur-sm lg:hidden ${open ? 'block' : 'hidden'}`} onClick={onClose} /><aside className={`fixed inset-y-0 left-0 z-40 flex w-[226px] flex-col border-r bg-sidebar transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
    <div className="flex h-[72px] items-center gap-3 border-b px-5"><span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><HardDrive className="size-[18px]" /></span><div><p className="text-[15px] font-black tracking-tight">자산플로우</p><p className="text-[9px] font-bold tracking-[.14em] text-muted-foreground">PC ASSET CONTROL</p></div><Button variant="ghost" size="icon-sm" className="ml-auto lg:hidden" onClick={onClose}><X /></Button></div>
    <nav className="flex-1 px-3 py-5" aria-label="주요 메뉴"><p className="mb-2 px-3 text-[10px] font-extrabold tracking-[.12em] text-muted-foreground">관리 메뉴</p><a href="#" className="nav-item nav-item-active"><LayoutDashboard />대시보드</a><a href="#assets" className="nav-item"><Monitor />PC 자산 <span className="ml-auto text-[11px]">408</span></a><a href="#locations" className="nav-item"><Building2 />현장별 현황</a><a href="#moves" className="nav-item"><Truck />이동 이력</a><div className="my-4 border-t" /><a href="#settings" className="nav-item"><Settings2 />설정</a></nav>
    <div className="m-3 rounded-2xl border bg-white/70 p-4"><div className="flex items-center gap-2 text-xs font-extrabold"><span className="size-2 rounded-full bg-emerald-500" /> 엑셀 데이터 연결됨</div><p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">PC 현황 845건의 이동 기록을 불러왔습니다.</p></div>
  </aside></>;
}

function Summary({ icon: Icon, label, value, note, tone }: { icon: typeof Box; label: string; value: string; note: string; tone: string }) {
  return <article className="summary-card"><span className={`summary-icon tone-${tone}`}><Icon /></span><div><p className="text-xs font-bold text-muted-foreground">{label}</p><p className="mt-2 text-[28px] font-black tracking-[-.05em]">{value}<span className="ml-1 text-xs font-bold">개</span></p><p className="mt-1 text-[11px] text-muted-foreground">{note}</p></div></article>;
}

function AssetRow({ asset, onSelect }: { asset: Asset; onSelect: () => void }) {
  const Icon = asset.type === '노트북' ? Laptop : Monitor;
  const kind = placeKind(asset);
  return <tr className="cursor-pointer border-t transition hover:bg-muted/35" onClick={onSelect} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onSelect(); }}>
    <td className="px-6 py-3.5"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-muted text-primary"><Icon className="size-4" /></span><div><p className="font-extrabold">{asset.id}</p><p className="text-[11px] text-muted-foreground">{asset.type}</p></div></div></td>
    <td className="max-w-[220px] px-3 py-3.5"><span className="flex items-center gap-1.5 font-semibold"><MapPin className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{asset.location}</span></span></td>
    <td className="px-3 py-3.5"><p className="font-semibold">{asset.user}</p>{asset.title && <p className="text-[11px] text-muted-foreground">{asset.title}</p>}</td>
    <td className="max-w-[230px] px-3 py-3.5"><p className="truncate font-semibold">{asset.cpu}</p><p className="truncate text-[11px] text-muted-foreground">RAM {asset.ram} · SSD {asset.ssd}</p></td>
    <td className="px-3 py-3.5 text-xs font-semibold">{formatDate(asset.inDate ?? asset.outDate)}</td>
    <td className="px-6 py-3.5"><span className={`status ${kind === 'site' ? 'status-active' : kind === 'office' ? 'status-idle' : 'status-unknown'}`}><i />{kind === 'site' ? '현장 배치' : kind === 'office' ? '본사 보유' : '확인 필요'}</span><p className="mt-1 text-[10px] text-muted-foreground">{asset.history.length}건</p></td>
  </tr>;
}

function Legend({ color, label, value }: { color: string; label: string; value: number }) { return <div className="flex min-w-24 items-center gap-2"><span className={`size-2 rounded-full ${color}`} /><span className="text-white/60">{label}</span><b className="ml-auto">{value}</b></div>; }

function AssetDetail({ asset, onOpenChange }: { asset: Asset | null; onOpenChange: (open: boolean) => void }) {
  return <Sheet open={Boolean(asset)} onOpenChange={onOpenChange}><SheetContent className="w-[min(92vw,560px)] overflow-y-auto sm:max-w-[560px]"><SheetHeader className="border-b p-6 pr-14"><SheetTitle className="text-xl font-black tracking-tight">{asset?.id}</SheetTitle><SheetDescription>{asset?.type} · 현재 {asset?.location}</SheetDescription></SheetHeader>{asset && <div className="space-y-6 px-6 pb-8">
    <div className={`rounded-2xl p-4 ${placeKind(asset) === 'unknown' ? 'bg-amber-50' : 'bg-emerald-50'}`}><div className="flex items-start gap-3"><span className={`grid size-10 place-items-center rounded-xl ${placeKind(asset) === 'unknown' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}><MapPin className="size-5" /></span><div><p className="text-[11px] font-bold text-muted-foreground">현재 위치</p><p className="mt-1 text-base font-black">{asset.location}</p><p className="mt-1 text-xs text-muted-foreground">{asset.user !== '미지정' ? `${asset.user}${asset.title ? ` · ${asset.title}` : ''}` : '사용자 미지정'}</p></div></div></div>
    <section><h3 className="section-label">장비 사양</h3><div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border"><Spec label="CPU" value={asset.cpu} /><Spec label="GPU" value={asset.gpu} /><Spec label="RAM" value={asset.ram} /><Spec label="SSD" value={asset.ssd} /><Spec label="HDD" value={asset.hdd} /><Spec label="구매일" value={formatDate(asset.purchaseDate)} /></div></section>
    {(asset.note || asset.failure || asset.flags.length > 0) && <section><h3 className="section-label">관리 메모</h3><div className="mt-3 rounded-2xl border bg-muted/35 p-4 text-xs leading-relaxed">{asset.failure && <p className="mb-2 flex items-start gap-2 font-bold text-red-700"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{asset.failure}</p>}{asset.note && <p>{asset.note}</p>}{asset.flags.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{asset.flags.map((flag) => <span key={flag} className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-muted-foreground shadow-sm">{flag}</span>)}</div>}</div></section>}
    <section><div className="flex items-center justify-between"><h3 className="section-label">이동 이력</h3><span className="text-[10px] font-bold text-muted-foreground">총 {asset.history.length}건</span></div><div className="mt-4 space-y-0">{[...asset.history].reverse().map((history, index) => <div key={`${history.location}-${index}`} className="relative flex gap-4 pb-5 last:pb-0"><div className="relative flex w-5 justify-center"><span className={`z-10 mt-1.5 size-2.5 rounded-full border-2 border-white ${index === 0 ? 'bg-emerald-500 ring-4 ring-emerald-50' : 'bg-slate-300'}`} />{index < asset.history.length - 1 && <span className="absolute bottom-0 top-3 w-px bg-border" />}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-extrabold">{history.location}</p>{index === 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">현재</span>}</div><p className="mt-1 text-[11px] text-muted-foreground">입고 {formatDate(history.inDate)} · 출고 {formatDate(history.outDate)}</p>{history.user && <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><UserRound className="size-3" />{history.user}</p>}{history.note && <p className="mt-2 rounded-lg bg-muted/50 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">{history.note}</p>}</div></div>)}</div></section>
  </div>}</SheetContent></Sheet>;
}

function Spec({ label, value }: { label: string; value: string }) { return <div className="bg-card p-3"><p className="text-[10px] font-bold text-muted-foreground">{label}</p><p className="mt-1 truncate text-xs font-extrabold" title={value}>{value || '-'}</p></div>; }
