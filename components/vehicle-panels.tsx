'use client';

import { useId, useState, type SubmitEvent } from 'react';
import {
  CheckCircle2,
  Phone,
  Plus,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  sourceVehicleRepairs,
  splitVehicleNotes,
  type VehicleRepair,
} from '@/lib/vehicle-records';

type InsuranceVehicle = {
  registrationNo: string;
  vehicleType: string;
  user: string;
  insurer: string;
  insuranceStart: string | null;
  insuranceEnd: string | null;
  insurancePremium: number | null;
  driverScope: string;
  emergencyCoverage: string;
  emergencyPhone: string;
  vehicleValueManwon: number | null;
  note: string;
  repairHistory: string;
};
const displayDate = (value: string | null) =>
  value?.replaceAll('-', '. ') || '미기재';
const money = (value: number | null) =>
  value === null
    ? '미기재'
    : `${new Intl.NumberFormat('ko-KR').format(value)}원`;

export function VehicleInsuranceTable({
  vehicles,
  compact = false,
}: {
  vehicles: InsuranceVehicle[];
  compact?: boolean;
}) {
  const groups = new Map<
    string,
    {
      insurer: string;
      plates: string[];
      coverage: { label: string; value: string }[];
    }
  >();
  for (const vehicle of vehicles) {
    const coverage = splitVehicleNotes(vehicle.note).coverage;
    if (!coverage.length) continue;
    const key = JSON.stringify([vehicle.insurer, coverage]);
    const group = groups.get(key);
    if (group) group.plates.push(vehicle.registrationNo);
    else
      groups.set(key, {
        insurer: vehicle.insurer || '보험사 미기재',
        plates: [vehicle.registrationNo],
        coverage,
      });
  }
  const notes = vehicles.flatMap((vehicle) => {
    const lines = (vehicle.note + '\n' + vehicle.repairHistory)
      .split('\n')
      .filter(
        (line) =>
          /운전자범위|사용자범위|누구나|임직원.*한정|차이금액/.test(line) &&
          !line.startsWith('N열 원문:'),
      );
    return lines.length
      ? [
          {
            plate: vehicle.registrationNo,
            text: [...new Set(lines)].join('\n'),
          },
        ]
      : [];
  });
  const knownPremiums = vehicles.filter(
    (vehicle) => vehicle.insurancePremium !== null,
  );
  const total = knownPremiums.length
    ? knownPremiums.reduce(
        (sum, vehicle) => sum + (vehicle.insurancePremium ?? 0),
        0,
      )
    : null;
  const one = vehicles[0];
  return (
    <section
      className={
        (compact ? 'mt-4' : 'mt-6') +
        ' overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-[0_8px_30px_rgba(30,64,175,.04)]'
      }
      aria-label={compact ? '차량 상세 보험 정보' : '차량 보험 현황'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-gradient-to-r from-blue-50 to-slate-50 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-blue-950">
              {compact ? '보험 정보' : '차량 보험 현황'}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {compact
                ? one?.registrationNo
                : '현재 조회 조건의 차량 ' + vehicles.length + '건'}
            </p>
          </div>
        </div>
        {!compact && (
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">
              기재 보험료 합계
            </p>
            <p className="mt-0.5 text-lg font-black tracking-tight text-blue-950">
              {money(total)}
            </p>
          </div>
        )}
      </div>
      {compact && one ? (
        <table className="w-full text-left text-xs" aria-label="보험 기본 정보">
          <tbody className="divide-y">
            {[
              ['보험사', one.insurer || '미기재'],
              [
                '가입기간',
                displayDate(one.insuranceStart) +
                  ' ~\n' +
                  displayDate(one.insuranceEnd),
              ],
              ['보험료', money(one.insurancePremium)],
              ['운전자 범위', one.driverScope || '미기재'],
              [
                '긴급출동',
                [one.emergencyCoverage, one.emergencyPhone]
                  .filter(Boolean)
                  .join(' / ') || '미기재',
              ],
              [
                '차량가액',
                one.vehicleValueManwon === null
                  ? '미기재'
                  : new Intl.NumberFormat('ko-KR').format(
                      one.vehicleValueManwon,
                    ) + '만원',
              ],
            ].map(([label, value]) => (
              <tr key={label}>
                <th
                  scope="row"
                  className="w-28 bg-slate-50/60 px-4 py-3 align-top font-semibold text-muted-foreground"
                >
                  {label}
                </th>
                <td className="whitespace-pre-line px-4 py-3 font-semibold leading-relaxed">
                  {value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="overflow-x-auto">
          <table
            className="w-full min-w-[1080px] text-left text-xs"
            aria-label="차량별 보험 현황표"
          >
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-500">
              <tr>
                {[
                  '차량번호 / 사용자',
                  '보험사',
                  '가입 시작일',
                  '가입 종료일',
                  '보험료 / 차량가액',
                  '운전자 범위',
                  '긴급출동 / 연락처',
                ].map((title) => (
                  <th key={title} className="whitespace-nowrap px-4 py-3">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {vehicles.map((vehicle) => (
                <tr
                  key={vehicle.registrationNo}
                  className="align-top hover:bg-blue-50/30"
                >
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-blue-900">
                      {vehicle.registrationNo}
                    </p>
                    <p className="mt-1 max-w-44 leading-relaxed text-muted-foreground">
                      {vehicle.user || '사용자 미기재'}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {vehicle.insurer || '미기재'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                    {displayDate(vehicle.insuranceStart)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                    {displayDate(vehicle.insuranceEnd)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <p className="font-bold">
                      {money(vehicle.insurancePremium)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      가액{' '}
                      {vehicle.vehicleValueManwon === null
                        ? '미기재'
                        : new Intl.NumberFormat('ko-KR').format(
                            vehicle.vehicleValueManwon,
                          ) + '만원'}
                    </p>
                  </td>
                  <td className="max-w-56 whitespace-pre-line px-4 py-3 font-semibold leading-relaxed">
                    {vehicle.driverScope || '미기재'}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">
                      {vehicle.emergencyCoverage || '미기재'}
                    </p>
                    {vehicle.emergencyPhone && (
                      <a
                        href={
                          'tel:' +
                          vehicle.emergencyPhone.replace(/[^0-9+]/g, '')
                        }
                        className="mt-1 flex items-center gap-1 whitespace-nowrap font-bold text-blue-700"
                      >
                        <Phone className="size-3" />
                        {vehicle.emergencyPhone}
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!vehicles.length && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              조회 조건에 해당하는 차량이 없습니다.
            </p>
          )}
        </div>
      )}
      {[...groups.entries()].map(([key, group]) => (
        <div key={key} className="border-t">
          <div className="bg-blue-50/50 px-4 py-3">
            <h4 className="text-xs font-extrabold text-blue-950">
              {compact ? '보장내용' : group.insurer + ' 보장내용'}
            </h4>
            {!compact && (
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                적용 차량: {group.plates.join(', ')}
              </p>
            )}
          </div>
          <table
            className="w-full text-left text-xs"
            aria-label={group.insurer + ' 보장내용표'}
          >
            <tbody className="divide-y">
              {group.coverage.map((item, index) => (
                <tr key={item.label + '-' + index}>
                  <th
                    scope="row"
                    className={
                      (compact ? 'w-28' : 'w-48') +
                      ' bg-slate-50/50 px-4 py-3 align-top font-semibold text-muted-foreground'
                    }
                  >
                    {item.label}
                  </th>
                  <td className="whitespace-pre-line px-4 py-3 font-semibold leading-relaxed">
                    {item.value || '원문 확인'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {compact && !groups.size && (
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">
          보장내용은 원장에 기재되지 않았습니다.
        </p>
      )}
      {notes.map((item) => (
        <div key={item.plate} className="border-t bg-amber-50/40 px-4 py-3">
          <p className="text-xs font-bold">{item.plate} 보험 변경 메모</p>
          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
            {item.text}
          </p>
        </div>
      ))}
    </section>
  );
}

export function VehicleRepairPanel({
  assetRef,
  sourceText,
  records,
  onSaved,
}: {
  assetRef: string;
  sourceText: string;
  records: VehicleRepair[];
  onSaved: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const formId = useId();
  const imported = sourceVehicleRepairs(sourceText).map((item, index) => ({
    id: `source-${index}`,
    date: item.date,
    dateText: item.dateText,
    description: item.description,
    imported: true,
  }));
  const saved = records
    .filter((item) => item.assetRef === assetRef)
    .map((item) => ({
      id: item.id,
      date: item.repairDate,
      dateText: undefined as string | undefined,
      description: item.description,
      imported: false,
    }));
  const rows = [...saved, ...imported]
    .filter(
      (row, index, all) =>
        all.findIndex(
          (item) =>
            item.date === row.date &&
            item.description.replace(/\s/g, '') ===
              row.description.replace(/\s/g, ''),
        ) === index,
    )
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'vehicleRepair',
          assetRef,
          repairDate: values.get('repairDate'),
          description: values.get('description'),
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || '저장하지 못했습니다.');
      await onSaved();
      form.reset();
      setAdding(false);
      setMessage('수리 이력을 저장했습니다.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : '저장하지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b bg-slate-50/70 p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <Wrench className="size-4 text-blue-600" />
            자동차 수리 내역{' '}
            <span className="text-xs font-semibold text-muted-foreground">
              {rows.length}건
            </span>
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            수리한 날짜와 정비 내용을 기록합니다.
          </p>
        </div>
        <Button
          size="sm"
          variant={adding ? 'outline' : 'default'}
          onClick={() => {
            setAdding(!adding);
            setMessage('');
          }}
        >
          {adding ? <X /> : <Plus />}
          {adding ? '닫기' : '수리 등록'}
        </Button>
      </div>
      {adding && (
        <form
          onSubmit={submit}
          className="grid gap-3 border-b bg-blue-50/40 p-4"
        >
          <label className="form-label" htmlFor={`${formId}-date`}>
            수리 날짜
            <Input
              id={`${formId}-date`}
              type="date"
              name="repairDate"
              required
              className="mt-2 h-10 bg-white"
            />
          </label>
          <label className="form-label" htmlFor={`${formId}-description`}>
            수리 내용
            <textarea
              id={`${formId}-description`}
              name="description"
              required
              maxLength={2000}
              placeholder="예: 엔진오일 교환, 앞 타이어 2개 교체"
              className="mt-2 min-h-24 w-full rounded-lg border bg-white p-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
            />
          </label>
          <Button disabled={saving} type="submit">
            {saving ? '저장 중…' : '수리 이력 저장'}
          </Button>
        </form>
      )}
      {message && (
        <output className="block border-b bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800">
          {message}
        </output>
      )}
      {rows.length ? (
        <div className="divide-y">
          {rows.map((row) => (
            <article key={row.id} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-blue-700">
                  {row.dateText ??
                    (row.date ? displayDate(row.date) : '수리일 미기재')}
                </p>
                <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                  {row.imported ? (
                    '기존 원장'
                  ) : (
                    <>
                      <CheckCircle2 className="size-3" />
                      등록 이력
                    </>
                  )}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                {row.description}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="px-5 py-8 text-center">
          <Wrench className="mx-auto size-6 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-muted-foreground">
            등록된 수리 내역이 없습니다.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            수리 등록을 눌러 첫 기록을 남겨 주세요.
          </p>
        </div>
      )}
    </section>
  );
}
