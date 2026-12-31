export interface HolidayItem {
  date: string; // YYYY-MM-DD
  name: string;
  type: 'national' | 'cuti';
  note?: string;
}

/**
 * Indonesian National Holidays & Collective Leave 2027
 * Official Source: SKB 3 Menteri No. 1205/2026, No. 3/2026, No. 2/2026
 */
export const HOLIDAYS_DATA: HolidayItem[] = [
  // Late 2026 baseline
  { date: '2026-12-25', name: 'Hari Raya Natal', type: 'national' },
  { date: '2026-12-24', name: 'Cuti Bersama Natal', type: 'cuti' },

  // 2027 SKB 3 Menteri
  { date: '2027-01-01', name: 'Tahun Baru Masehi', type: 'national' },
  { date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW 1448 H', type: 'national' },

  { date: '2027-02-05', name: 'Cuti Bersama Tahun Baru Imlek 2578', type: 'cuti' },
  { date: '2027-02-06', name: 'Tahun Baru Imlek 2578 Kongzili', type: 'national' },

  { date: '2027-03-08', name: 'Hari Suci Nyepi Tahun Baru Saka 1949', type: 'national' },
  { date: '2027-03-09', name: 'Cuti Bersama Idul Fitri 1448 H', type: 'cuti' },
  { date: '2027-03-10', name: 'Hari Raya Idul Fitri 1448 H', type: 'national', note: 'Menunggu sidang isbat' },
  { date: '2027-03-11', name: 'Hari Raya Idul Fitri 1448 H', type: 'national' },
  { date: '2027-03-12', name: 'Cuti Bersama Idul Fitri 1448 H', type: 'cuti' },
  { date: '2027-03-15', name: 'Cuti Bersama Idul Fitri 1448 H', type: 'cuti' },
  { date: '2027-03-25', name: 'Cuti Bersama Wafat Yesus Kristus', type: 'cuti' },
  { date: '2027-03-26', name: 'Wafat Yesus Kristus', type: 'national' },
  { date: '2027-03-28', name: 'Kebangkitan Yesus Kristus (Paskah)', type: 'national' },

  { date: '2027-05-01', name: 'Hari Buruh Internasional', type: 'national' },
  { date: '2027-05-06', name: 'Kenaikan Yesus Kristus', type: 'national' },
  { date: '2027-05-17', name: 'Hari Raya Idul Adha 1448 H', type: 'national', note: 'Menunggu sidang isbat' },
  { date: '2027-05-18', name: 'Cuti Bersama Idul Adha 1448 H', type: 'cuti' },
  { date: '2027-05-19', name: 'Cuti Bersama Waisak 2571 BE', type: 'cuti' },
  { date: '2027-05-20', name: 'Hari Raya Waisak 2571 BE', type: 'national' },

  { date: '2027-06-01', name: 'Hari Lahir Pancasila', type: 'national' },
  { date: '2027-06-06', name: 'Tahun Baru Islam 1 Muharam 1449 H', type: 'national' },

  { date: '2027-08-15', name: 'Maulid Nabi Muhammad SAW', type: 'national' },
  { date: '2027-08-17', name: 'Hari Kemerdekaan Republik Indonesia', type: 'national' },

  { date: '2027-12-24', name: 'Cuti Bersama Natal', type: 'cuti' },
  { date: '2027-12-25', name: 'Hari Raya Natal', type: 'national' },
  { date: '2027-12-26', name: 'Isra Mikraj Nabi Muhammad SAW 1449 H', type: 'national' },
];

export const HOLIDAY_MAP = new Map<string, HolidayItem[]>();
for (const h of HOLIDAYS_DATA) {
  const existing = HOLIDAY_MAP.get(h.date) ?? [];
  existing.push(h);
  HOLIDAY_MAP.set(h.date, existing);
}

export function getHolidaysForDate(dateKey: string): HolidayItem[] {
  return HOLIDAY_MAP.get(dateKey) ?? [];
}

export interface LongWeekendItem {
  start: string;
  end: string;
  days: number;
  title: string;
  takeLeave?: string;
}

/**
 * Automatically detects contiguous long weekends (3+ days off including Sat/Sun, National Holidays, and Cuti Bersama)
 * plus 1-day bridge recommendations for a given year.
 */
export function getLongWeekends(year: number): LongWeekendItem[] {
  const result: LongWeekendItem[] = [];
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31);

  const isOff = (d: Date): { off: boolean; label?: string } => {
    const key = formatDateKey(d);
    const items = HOLIDAY_MAP.get(key);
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

  // Detect Tuesday/Thursday single-day bridge leave ideas
  const bridgeCur = new Date(startDate);
  while (bridgeCur <= endDate) {
    const key = formatDateKey(bridgeCur);
    const items = HOLIDAY_MAP.get(key);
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
