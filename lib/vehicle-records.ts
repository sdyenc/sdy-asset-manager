export type VehicleHistoryEntry = {
  location: string;
  manager: string;
  startDate: string | null;
  endDate: string | null;
  startDateText?: string;
  note: string;
  kind?: string;
  source?: string;
  sortKey?: string;
  current?: boolean;
};

export type VehicleRepair = {
  id: string;
  assetRef: string;
  repairDate: string;
  description: string;
  createdAt: string;
};

export function isValidVehicleDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function readRecordDate(input: string) {
  const text = input.trim().replace(/^(?:->|→|>)\s*/, '');
  const full = text.match(
    /^(\d{4}|\d{2})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})(?:일)?(?=\D|$)/,
  );
  if (full) {
    const year = full[1].length === 2 ? `20${full[1]}` : full[1];
    const date = `${year}-${full[2].padStart(2, '0')}-${full[3].padStart(2, '0')}`;
    if (isValidVehicleDate(date))
      return {
        date,
        label: undefined,
        key: date,
        rest: text.slice(full[0].length).trim(),
      };
  }
  const month = text.match(/^(\d{4}|\d{2})[.\-/년\s]+(\d{1,2})(?:월)?(?=\D|$)/);
  if (month && Number(month[2]) >= 1 && Number(month[2]) <= 12) {
    const year = month[1].length === 2 ? `20${month[1]}` : month[1];
    const ym = `${year}-${month[2].padStart(2, '0')}`;
    return {
      date: null,
      label: `${ym.replace('-', '. ')} (일자 미기재)`,
      key: `${ym}-00`,
      rest: text.slice(month[0].length).trim(),
    };
  }
  const year = text.match(/^(20\d{2})년\s*/);
  if (year)
    return {
      date: null,
      label: `${year[1]}년 (월·일 미기재)`,
      key: `${year[1]}-00-00`,
      rest: text.slice(year[0].length).trim(),
    };
  return { date: null, label: undefined, key: '', rest: text };
}

const coverageStart =
  /^(?:대인배상|대물배상|자기신체사고|자동차상해|무보험차상해|자기차량손해)/;
const coverageContinuation = /^(?:사망\s*\d|최소\s*\d|대인배상\s*2)/;

export function splitVehicleNotes(note: string) {
  const memo: string[] = [];
  const coverage: { label: string; value: string }[] = [];
  let inCoverage = false;
  for (const line of note.split(/\r?\n/)) {
    const text = line.trim();
    if (text.startsWith('원본:')) {
      inCoverage = false;
      memo.push(line);
      continue;
    }
    if (coverageStart.test(text)) {
      inCoverage = true;
      const colon = text.indexOf(':');
      const firstPerson = text.match(
        /^대인배상\s*1,2\s*:\s*대인배상\s*1\s*:\s*(.*)$/,
      );
      coverage.push({
        label: firstPerson
          ? '대인배상 1'
          : colon < 0
            ? text
            : text.slice(0, colon).trim(),
        value: firstPerson
          ? firstPerson[1]
          : colon < 0
            ? ''
            : text.slice(colon + 1).trim(),
      });
    } else if (
      inCoverage &&
      coverageContinuation.test(text) &&
      coverage.length
    ) {
      coverage[coverage.length - 1].value += `\n${text}`;
    } else {
      inCoverage = false;
      memo.push(line);
    }
  }
  return { memo: memo.join('\n').trim(), coverage };
}

function destination(input: string) {
  let rest = input.replace(/(?:차량)?이동\s*$/, '').trim();
  const arrow = rest.split(/\s*(?:->|→|>)\s*/).filter(Boolean);
  if (arrow.length > 1) rest = arrow.at(-1)!;
  else if (/^본사\s*-/.test(rest)) rest = rest.replace(/^본사\s*-\s*/, '');
  else if (/본사(?:로)?$/.test(rest)) rest = '본사';
  else if (
    rest.includes('-') &&
    !/^(현대|현엔|헨엔|KCC|SK|GS|코오롱|메테우스|롯데|대우|쌍용|포스코|에스엠스틸)-/i.test(
      rest,
    )
  )
    rest = rest.slice(rest.indexOf('-') + 1).trim();
  if (/본사\s*공용차량/.test(rest)) return '본사 (공용차량)';
  if (/판매\s*완료/.test(rest)) return '판매 완료';
  if (/^이동$/.test(input.trim())) return '이동 장소 미기재';
  rest = rest.replace(/\s*\(\d{2,3}[가-힣]\d{4}\)/g, '');
  rest = rest
    .replace(/\s*차\s*반납$/, '')
    .replace(/\s*차량$/, '')
    .replace(/(?:으로|로)\s*$/, '')
    .replace(/\s*개인\s*사용$/, '')
    .replace(/(?:으로|로)?\s*인수함?\s*$/, '')
    .replace(/\s*이전$/, '')
    .trim();
  if (rest.endsWith('집에')) rest = rest.slice(0, -1);
  return rest || '이동 장소 미기재';
}

export function vehicleMemoHistory(
  note: string,
  repairMemo = '',
): VehicleHistoryEntry[] {
  const results: VehicleHistoryEntry[] = [];
  let rawColumn = '';
  let pending = '';
  let anchor = '';
  const lines = splitVehicleNotes(note)
    .memo.split(/\r?\n/)
    .map((raw) => ({ raw, source: '관리 메모' }));
  lines.push(
    ...repairMemo
      .split(/\r?\n/)
      .filter((raw) => /반납|차량이동|차량\s*이전/.test(raw))
      .map((raw) => ({ raw, source: '기존 수리 메모' })),
  );
  for (const { raw, source } of lines) {
    let line = raw.trim();
    if (
      !line ||
      line.startsWith('원본:') ||
      line.startsWith('차량번호 미확인:')
    )
      continue;
    const column = line.match(/^([A-Z])열 원문:\s*/);
    if (column) {
      rawColumn = column[1];
      line = line.slice(column[0].length);
    }
    if (
      rawColumn &&
      !['E', 'H', 'Q'].includes(rawColumn) &&
      source !== '기존 수리 메모'
    )
      continue;
    if (
      !line ||
      /운전자|수리|교체|리스종료\s*예정|원본 하단|반납 기록 반영/.test(line)
    )
      continue;
    const date = readRecordDate(pending ? `${pending} ${line}` : line);
    if (date.key && !date.rest) {
      pending = line;
      continue;
    }
    const combined = pending ? `${pending}\n${line}` : raw;
    pending = '';
    const movement =
      /이동|이전|반납|인수|판매\s*완료|개인\s*사용|공용차량/.test(date.rest) ||
      /->|→|>/.test(date.rest) ||
      (Boolean(date.key) && /본사|현장|서울A\/S|현엔-|현대-/.test(date.rest)) ||
      date.rest.startsWith('도남힐스테이트-KCC오페라');
    if (!movement || !date.rest) continue;
    if (date.key) anchor = date.key;
    const location = destination(date.rest);
    const entry: VehicleHistoryEntry = {
      location,
      manager: '',
      startDate: date.date,
      endDate: null,
      ...(date.label ? { startDateText: date.label } : {}),
      note: combined.trim(),
      source,
      current: false,
      kind: /인수/.test(date.rest)
        ? '인수 기록'
        : /판매|반납/.test(date.rest)
          ? '이동·반납 기록'
          : '이동 기록',
      sortKey: date.key || anchor,
    };
    const duplicate = results.find(
      (item) =>
        (item.note === entry.note && item.startDate === entry.startDate) ||
        (entry.startDate &&
          item.startDate === entry.startDate &&
          item.kind === entry.kind &&
          locationKey(item.location) === locationKey(entry.location)),
    );
    if (duplicate)
      duplicate.note = [...new Set([duplicate.note, entry.note])].join('\n');
    else results.push(entry);
  }
  return results;
}

function locationKey(value: string) {
  return value.toLowerCase().replace(/[\s\-()·]/g, '');
}

export function vehicleTimeline(
  note: string,
  repairMemo: string,
  added: VehicleHistoryEntry[],
  currentLocation: string,
): VehicleHistoryEntry[] {
  const rows = vehicleMemoHistory(note, repairMemo);
  for (const entry of added) {
    const duplicate = rows.findIndex(
      (row) =>
        entry.startDate &&
        row.startDate === entry.startDate &&
        locationKey(row.location) === locationKey(entry.location),
    );
    if (duplicate < 0)
      rows.push({
        ...entry,
        sortKey: entry.startDate ?? entry.sortKey,
        current: false,
      });
    else
      rows[duplicate] = {
        ...rows[duplicate],
        ...entry,
        note: [
          ...new Set([rows[duplicate].note, entry.note].filter(Boolean)),
        ].join('\n'),
        kind: '메모·등록 이력',
        current: false,
      };
  }
  const ordered = rows.sort((a, b) =>
    (a.sortKey ?? a.startDate ?? '').localeCompare(
      b.sortKey ?? b.startDate ?? '',
    ),
  );
  const last = ordered.at(-1);
  if (last && locationKey(last.location) === locationKey(currentLocation))
    last.current = true;
  else if (currentLocation)
    ordered.push({
      location: currentLocation,
      manager: currentLocation,
      startDate: null,
      endDate: null,
      note: '차량 원장에 기록된 현재 사용자·현장입니다. 이 위치의 실제 이동일은 별도 기재되지 않았습니다.',
      kind: '현재 원장 상태',
      current: true,
    });
  return ordered;
}

export function sourceVehicleRepairs(text: string) {
  const records: {
    date: string | null;
    dateText?: string;
    description: string;
  }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /반납|운전자|한정|누구나|차이금액/.test(line)) continue;
    const date = readRecordDate(line);
    if (!date.rest) continue;
    records.push({
      date: date.date,
      dateText: date.label,
      description: date.rest,
    });
  }
  return records;
}
