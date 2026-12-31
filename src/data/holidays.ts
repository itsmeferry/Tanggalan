export type HolidayRegion = 'ID' | 'MY' | 'SG';

export interface HolidayItem {
  date: string; // YYYY-MM-DD
  name: string;
  type: 'national' | 'cuti';
  region: HolidayRegion;
  note?: string;
}

export const HOLIDAY_REGIONS: { id: HolidayRegion; label: string; authority: string }[] = [
  { id: 'ID', label: 'Indonesia', authority: 'SKB 3 Menteri No. 1205/2026' },
  { id: 'MY', label: 'Malaysia', authority: 'Persekutuan Malaysia 2027' },
  { id: 'SG', label: 'Singapore', authority: 'MOM Singapore 2027' },
];

/**
 * Indonesia 2027 (SKB 3 Menteri No. 1205/2026, No. 3/2026, No. 2/2026)
 * Exact 18 National Holidays + 8 Cuti Bersama (+ late 2026 baseline)
 */
const ID_HOLIDAYS: HolidayItem[] = [
  // Late 2026 baseline
  { date: '2026-12-24', name: 'Cuti Bersama Natal', type: 'cuti', region: 'ID' },
  { date: '2026-12-25', name: 'Hari Raya Natal', type: 'national', region: 'ID' },

  // 2027 National Holidays (18 days)
  { date: '2027-01-01', name: 'Tahun Baru Masehi', type: 'national', region: 'ID' },
  { date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW 1448 H', type: 'national', region: 'ID' },
  { date: '2027-02-06', name: 'Tahun Baru Imlek 2578 Kongzili', type: 'national', region: 'ID' },
  { date: '2027-03-08', name: 'Hari Suci Nyepi Tahun Baru Saka 1949', type: 'national', region: 'ID' },
  { date: '2027-03-10', name: 'Hari Raya Idul Fitri 1448 H', type: 'national', region: 'ID', note: 'Menunggu sidang isbat' },
  { date: '2027-03-11', name: 'Hari Raya Idul Fitri 1448 H', type: 'national', region: 'ID' },
  { date: '2027-03-26', name: 'Wafat Yesus Kristus', type: 'national', region: 'ID' },
  { date: '2027-03-28', name: 'Kebangkitan Yesus Kristus (Paskah)', type: 'national', region: 'ID' },
  { date: '2027-05-01', name: 'Hari Buruh Internasional', type: 'national', region: 'ID' },
  { date: '2027-05-06', name: 'Kenaikan Yesus Kristus', type: 'national', region: 'ID' },
  { date: '2027-05-17', name: 'Hari Raya Idul Adha 1448 H', type: 'national', region: 'ID', note: 'Menunggu sidang isbat' },
  { date: '2027-05-20', name: 'Hari Raya Waisak 2571 BE', type: 'national', region: 'ID' },
  { date: '2027-06-01', name: 'Hari Lahir Pancasila', type: 'national', region: 'ID' },
  { date: '2027-06-06', name: 'Tahun Baru Islam 1 Muharam 1449 H', type: 'national', region: 'ID' },
  { date: '2027-08-15', name: 'Maulid Nabi Muhammad SAW', type: 'national', region: 'ID' },
  { date: '2027-08-17', name: 'Hari Kemerdekaan Republik Indonesia', type: 'national', region: 'ID' },
  { date: '2027-12-25', name: 'Hari Raya Natal', type: 'national', region: 'ID' },
  { date: '2027-12-26', name: 'Isra Mikraj Nabi Muhammad SAW 1449 H', type: 'national', region: 'ID' },

  // 2027 Cuti Bersama (8 days)
  { date: '2027-02-05', name: 'Cuti Bersama Tahun Baru Imlek 2578', type: 'cuti', region: 'ID' },
  { date: '2027-03-09', name: 'Cuti Bersama Idul Fitri 1448 H', type: 'cuti', region: 'ID' },
  { date: '2027-03-12', name: 'Cuti Bersama Idul Fitri 1448 H', type: 'cuti', region: 'ID' },
  { date: '2027-03-15', name: 'Cuti Bersama Idul Fitri 1448 H', type: 'cuti', region: 'ID' },
  { date: '2027-03-25', name: 'Cuti Bersama Wafat Yesus Kristus', type: 'cuti', region: 'ID' },
  { date: '2027-05-18', name: 'Cuti Bersama Idul Adha 1448 H', type: 'cuti', region: 'ID' },
  { date: '2027-05-19', name: 'Cuti Bersama Waisak 2571 BE', type: 'cuti', region: 'ID' },
  { date: '2027-12-24', name: 'Cuti Bersama Natal', type: 'cuti', region: 'ID' },
];

const MY_HOLIDAYS: HolidayItem[] = [
  { date: '2027-01-01', name: 'Tahun Baru (Sebagian Negeri)', type: 'national', region: 'MY' },
  { date: '2027-02-06', name: 'Tahun Baru Cina', type: 'national', region: 'MY' },
  { date: '2027-02-07', name: 'Tahun Baru Cina (Hari Kedua)', type: 'national', region: 'MY' },
  { date: '2027-03-10', name: 'Hari Raya Aidilfitri', type: 'national', region: 'MY' },
  { date: '2027-03-11', name: 'Hari Raya Aidilfitri (Hari Kedua)', type: 'national', region: 'MY' },
  { date: '2027-05-01', name: 'Hari Pekerja', type: 'national', region: 'MY' },
  { date: '2027-05-17', name: 'Hari Raya Aidiladha', type: 'national', region: 'MY' },
  { date: '2027-05-20', name: 'Hari Wesak', type: 'national', region: 'MY' },
  { date: '2027-06-06', name: 'Awal Muharam (Maal Hijrah)', type: 'national', region: 'MY' },
  { date: '2027-06-07', name: 'Hari Keputeraan YDP Agong', type: 'national', region: 'MY' },
  { date: '2027-08-15', name: 'Maulidur Rasul', type: 'national', region: 'MY' },
  { date: '2027-08-31', name: 'Hari Kebangsaan Malaysia', type: 'national', region: 'MY' },
  { date: '2027-09-16', name: 'Hari Malaysia', type: 'national', region: 'MY' },
  { date: '2027-10-29', name: 'Hari Deepavali', type: 'national', region: 'MY' },
  { date: '2027-12-25', name: 'Hari Krismas', type: 'national', region: 'MY' },
];

const SG_HOLIDAYS: HolidayItem[] = [
  { date: '2027-01-01', name: "New Year's Day", type: 'national', region: 'SG' },
  { date: '2027-02-06', name: 'Chinese New Year', type: 'national', region: 'SG' },
  { date: '2027-02-07', name: 'Chinese New Year (Day 2)', type: 'national', region: 'SG' },
  { date: '2027-03-10', name: 'Hari Raya Puasa', type: 'national', region: 'SG' },
  { date: '2027-03-26', name: 'Good Friday', type: 'national', region: 'SG' },
  { date: '2027-05-01', name: 'Labour Day', type: 'national', region: 'SG' },
  { date: '2027-05-17', name: 'Hari Raya Haji', type: 'national', region: 'SG' },
  { date: '2027-05-20', name: 'Vesak Day', type: 'national', region: 'SG' },
  { date: '2027-08-09', name: 'National Day', type: 'national', region: 'SG' },
  { date: '2027-10-29', name: 'Deepavali', type: 'national', region: 'SG' },
  { date: '2027-12-25', name: 'Christmas Day', type: 'national', region: 'SG' },
];

export const HOLIDAYS_DATA: HolidayItem[] = ID_HOLIDAYS;

export const HOLIDAYS_BY_REGION: Record<HolidayRegion, HolidayItem[]> = {
  ID: ID_HOLIDAYS,
  MY: MY_HOLIDAYS,
  SG: SG_HOLIDAYS,
};

function buildMap(items: HolidayItem[]): Map<string, HolidayItem[]> {
  const map = new Map<string, HolidayItem[]>();
  for (const h of items) {
    const existing = map.get(h.date) ?? [];
    existing.push(h);
    map.set(h.date, existing);
  }
  return map;
}

export const HOLIDAY_MAPS: Record<HolidayRegion, Map<string, HolidayItem[]>> = {
  ID: buildMap(ID_HOLIDAYS),
  MY: buildMap(MY_HOLIDAYS),
  SG: buildMap(SG_HOLIDAYS),
};

export const HOLIDAY_MAP = HOLIDAY_MAPS.ID;

export function getHolidaysForDate(dateKey: string, region: HolidayRegion = 'ID'): HolidayItem[] {
  return HOLIDAY_MAPS[region].get(dateKey) ?? [];
}

export function getHolidaysForYear(year: number, region: HolidayRegion = 'ID'): HolidayItem[] {
  const prefix = `${year}-`;
  return HOLIDAYS_BY_REGION[region]
    .filter((h) => h.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface LongWeekendItem {
  start: string;
  end: string;
  days: number;
  title: string;
  takeLeave?: string;
}

export function getLongWeekends(year: number, region: HolidayRegion = 'ID'): LongWeekendItem[] {
  const map = HOLIDAY_MAPS[region];
  const result: LongWeekendItem[] = [];
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);

  const isOff = (d: Date): { off: boolean; label?: string } => {
    const key = formatDateKey(d);
    const items = map.get(key);
    if (items && items.length > 0) {
      return { off: true, label: items[0].name };
    }
    const dow = d.getDay();
    if (dow === 0 || dow === 6) return { off: true };
    return { off: false };
  };

  let cur = new Date(startDate);
  while (cur <= endDate) {
    if (isOff(cur).off) {
      const blockStart = new Date(cur);
      const labels: string[] = [];
      let count = 0;
      let hasWeekdayHoliday = false;
      while (cur <= endDate && isOff(cur).off) {
        const info = isOff(cur);
        if (info.label) {
          labels.push(info.label);
          if (cur.getDay() !== 0 && cur.getDay() !== 6) hasWeekdayHoliday = true;
        }
        count++;
        cur.setDate(cur.getDate() + 1);
      }
      const blockEnd = new Date(cur);
      blockEnd.setDate(blockEnd.getDate() - 1);
      if (count >= 3 && hasWeekdayHoliday) {
        result.push({
          start: formatDateKey(blockStart),
          end: formatDateKey(blockEnd),
          days: count,
          title: labels[0] ?? 'Libur Panjang',
        });
      }
    } else {
      cur.setDate(cur.getDate() + 1);
    }
  }

  // Bridge leave suggestions (Tue/Thu single-day bridge)
  const bridgeCur = new Date(startDate);
  while (bridgeCur <= endDate) {
    const key = formatDateKey(bridgeCur);
    const items = map.get(key);
    if (items && items.length > 0) {
      const dow = bridgeCur.getDay();
      if (dow === 2) {
        const mon = new Date(bridgeCur);
        mon.setDate(mon.getDate() - 1);
        if (!isOff(mon).off) {
          const sat = new Date(mon);
          sat.setDate(sat.getDate() - 2);
          result.push({
            start: formatDateKey(sat),
            end: key,
            days: 4,
            title: items[0].name,
            takeLeave: formatDateKey(mon),
          });
        }
      } else if (dow === 4) {
        const fri = new Date(bridgeCur);
        fri.setDate(fri.getDate() + 1);
        if (!isOff(fri).off) {
          const sun = new Date(fri);
          sun.setDate(sun.getDate() + 2);
          result.push({
            start: key,
            end: formatDateKey(sun),
            days: 4,
            title: items[0].name,
            takeLeave: formatDateKey(fri),
          });
        }
      }
    }
    bridgeCur.setDate(bridgeCur.getDate() + 1);
  }

  return result.sort((a, b) => a.start.localeCompare(b.start));
}

export function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}
