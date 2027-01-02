import { formatDateKey } from '../data/holidays';

/**
 * Parser teks jadwal offline cerdas (TGL-007 sisa) — Bahasa Indonesia & Inggris.
 * Tidak membutuhkan izin baca notifikasi sistem; bekerja langsung saat user
 * menempel teks di Editor atau mengetik cepat di BottomQuickBar.
 */
export interface SmartParseResult {
  title: string;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:mm
  endTime?: string; // HH:mm
  location?: string;
  /** True bila minimal satu field (tanggal / jam / lokasi) berhasil diekstrak. */
  hasSignal: boolean;
  /** Ringkasan 1 baris untuk preview halus. */
  summary: string;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, agustus: 7, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9, october: 9,
  nov: 10, november: 10,
  des: 11, desember: 11, dec: 11, december: 11,
};

const WEEKDAY_MAP: Record<string, number> = {
  minggu: 0, ahad: 0, sun: 0, sunday: 0,
  senin: 1, mon: 1, monday: 1,
  selasa: 2, tue: 2, tuesday: 2,
  rabu: 3, wed: 3, wednesday: 3,
  kamis: 4, thu: 4, thursday: 4,
  jumat: 5, "jum'at": 5, fri: 5, friday: 5,
  sabtu: 6, sat: 6, saturday: 6,
};

const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidLocalDate(y: number, m: number, d: number): boolean {
  if (m < 0 || m > 11 || d < 1 || d > 31) return false;
  const dt = new Date(y, m, d);
  return dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d;
}

function adjustMeridiem(hour: number, periodRaw?: string): number {
  if (!periodRaw) return hour;
  const p = periodRaw.toLowerCase();
  if (p === 'pm' || p === 'siang' || p === 'sore' || p === 'malam') {
    if (hour === 12) return p === 'malam' ? 0 : 12;
    if (hour >= 1 && hour <= 11) {
      if (p === 'siang' && hour >= 10) return hour; // 11 siang = 11:00
      return hour + 12;
    }
  } else if (p === 'am' || p === 'pagi') {
    if (hour === 12) return 0;
  }
  return hour;
}

function fmtShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${d} ${MONTH_SHORT_ID[(m ?? 1) - 1] ?? ''}${y ? ` ${y}` : ''}`.trim();
}

function cleanupSpaces(text: string): string {
  return text
    .replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Ekstrak judul, tanggal, jam mulai/selesai, dan lokasi dari teks bebas.
 */
export function smartParseEventText(
  input: string,
  baseDate: Date = new Date()
): SmartParseResult | null {
  const original = input.trim();
  if (!original) return null;

  let working = original;
  let parsedDate: string | undefined;
  let startTime: string | undefined;
  let endTime: string | undefined;
  let location: string | undefined;

  // 1) Ekstrak rentang jam terlebih dahulu, mis. "14:00-15:30" / "14.00 – 15.30" / "9am-11am"
  const rangeRe = /\b(?:(?:jam|pukul|at)\s+)?([01]?\d|2[0-3])(?:[:.]([0-5]\d))?\s*(am|pm|pagi|siang|sore|malam)?\s*(?:-|–|—|s\/?d|sampai|to)\s*([01]?\d|2[0-3])(?:[:.]([0-5]\d))?\s*(am|pm|pagi|siang|sore|malam)?\b/i;
  const rangeMatch = working.match(rangeRe);
  if (rangeMatch) {
    const hasDelimOrUnit =
      rangeMatch[2] !== undefined ||
      rangeMatch[5] !== undefined ||
      rangeMatch[3] !== undefined ||
      rangeMatch[6] !== undefined ||
      /\b(jam|pukul|at)\b/i.test(rangeMatch[0]);
    if (hasDelimOrUnit) {
      const shRaw = Number(rangeMatch[1]);
      const sm = Number(rangeMatch[2] ?? '0');
      const ehRaw = Number(rangeMatch[4]);
      const em = Number(rangeMatch[5] ?? '0');
      const endPeriod = rangeMatch[6];
      const startPeriod = rangeMatch[3] ?? (shRaw <= 12 && !rangeMatch[2] && endPeriod ? endPeriod : undefined);
      const sh = adjustMeridiem(shRaw, startPeriod);
      const eh = adjustMeridiem(ehRaw, endPeriod);
      if (sh >= 0 && sh <= 23 && eh >= 0 && eh <= 23) {
        startTime = `${pad2(sh)}:${pad2(sm)}`;
        endTime = `${pad2(eh)}:${pad2(em)}`;
        working = working.replace(rangeMatch[0], ' ');
      }
    }
  }

  // 2) Jam tunggal bila tidak ada rentang: "jam 19.30", "pukul 7 malam", "at 9:30 am", "09.30"
  if (!startTime) {
    const singleClockRe = /\b(?:(jam|pukul|at)\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(am|pm|pagi|siang|sore|malam|wib|wita|wit))?\b/i;
    const mClock = working.match(singleClockRe);
    if (mClock) {
      const h = adjustMeridiem(Number(mClock[2]), mClock[4]);
      if (h >= 0 && h <= 23) {
        startTime = `${pad2(h)}:${mClock[3]}`;
        working = working.replace(mClock[0], ' ');
      }
    } else {
      const wordHourRe = /\b(?:(jam|pukul|at)\s+)([01]?\d|2[0-3])(?:\s*(am|pm|pagi|siang|sore|malam|wib|wita|wit))?\b|\b(1[0-2]|[1-9])\s*(am|pm|pagi|siang|sore|malam)\b/i;
      const mHour = working.match(wordHourRe);
      if (mHour) {
        const rawH = Number(mHour[2] ?? mHour[4]);
        const period = mHour[3] ?? mHour[5];
        const h = adjustMeridiem(rawH, period);
        if (h >= 0 && h <= 23) {
          startTime = `${pad2(h)}:00`;
          working = working.replace(mHour[0], ' ');
        }
      }
    }
  }

  // 3) Tanggal: ISO, DD/MM/YYYY, DD Mon [YYYY], relatif (hari ini/besok/lusa/today/tomorrow), nama hari
  const base = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());

  const isoRe = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/;
  const dmyRe = /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/;
  const dmTextRe = /\b(\d{1,2})\s+(jan|januari|january|feb|februari|february|mar|maret|march|apr|april|mei|may|jun|juni|june|jul|juli|july|agu|agt|agustus|aug|august|sep|sept|september|okt|oktober|oct|october|nov|november|des|desember|dec|december)(?:\s+(20\d{2}))?\b/i;
  const relRe = /\b(hari\s+ini|dina\s+iki|today|besok|sesuk|tomorrow|lusa|embesok|day\s+after\s+tomorrow)\b/i;
  const weekdayRe = /\b(?:(hari|on|next)\s+)?(minggu|ahad|senin|selasa|rabu|kamis|jum'?at|sabtu|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i;

  const isoM = working.match(isoRe);
  const dmyM = !isoM ? working.match(dmyRe) : null;
  const dmM = !isoM && !dmyM ? working.match(dmTextRe) : null;
  const relM = !isoM && !dmyM && !dmM ? working.match(relRe) : null;
  const wdM = !isoM && !dmyM && !dmM && !relM ? working.match(weekdayRe) : null;

  if (isoM) {
    const y = Number(isoM[1]);
    const m = Number(isoM[2]) - 1;
    const d = Number(isoM[3]);
    if (isValidLocalDate(y, m, d)) {
      parsedDate = formatDateKey(new Date(y, m, d));
      working = working.replace(isoM[0], ' ');
    }
  } else if (dmyM) {
    const d = Number(dmyM[1]);
    const m = Number(dmyM[2]) - 1;
    const y = Number(dmyM[3]);
    if (isValidLocalDate(y, m, d)) {
      parsedDate = formatDateKey(new Date(y, m, d));
      working = working.replace(dmyM[0], ' ');
    }
  } else if (dmM) {
    const d = Number(dmM[1]);
    const m = MONTH_MAP[dmM[2].toLowerCase()];
    const y = dmM[3] ? Number(dmM[3]) : base.getFullYear();
    if (m !== undefined && isValidLocalDate(y, m, d)) {
      parsedDate = formatDateKey(new Date(y, m, d));
      working = working.replace(dmM[0], ' ');
    }
  } else if (relM) {
    const key = relM[1].toLowerCase().replace(/\s+/g, ' ');
    const dt = new Date(base.getTime());
    if (key === 'besok' || key === 'sesuk' || key === 'tomorrow') {
      dt.setDate(dt.getDate() + 1);
    } else if (key === 'lusa' || key === 'embesok' || key === 'day after tomorrow') {
      dt.setDate(dt.getDate() + 2);
    }
    parsedDate = formatDateKey(dt);
    working = working.replace(relM[0], ' ');
  } else if (wdM) {
    const targetDow = WEEKDAY_MAP[wdM[2].toLowerCase()];
    if (targetDow !== undefined) {
      const dt = new Date(base.getTime());
      let delta = (targetDow - base.getDay() + 7) % 7;
      if (delta === 0 && (wdM[1]?.toLowerCase() === 'next')) delta = 7;
      dt.setDate(dt.getDate() + delta);
      parsedDate = formatDateKey(dt);
      working = working.replace(wdM[0], ' ');
    }
  }

  // 4) Lokasi: pola "di <tempat>" atau "@ <tempat>" di bagian akhir/tengah kalimat
  const locRe = /(?:^|\s)(?:di|@)\s+([^,;\n]+?)(?=\s*$|\s*(?:[,;]|\b(?:dan|with|dengan|catatan|note)\b))/i;
  const locMatch = working.match(locRe);
  if (locMatch) {
    const candidate = cleanupSpaces(locMatch[1]);
    if (candidate.length >= 2) {
      location = candidate;
      working = working.replace(locMatch[0], ' ');
    }
  }

  // Bersihkan sisa kata sambung menggantung di akhir/awal
  working = cleanupSpaces(
    working.replace(/\b(pada|on|at|jam|pukul)\s*$/i, '')
  );

  const title = working || original;
  const hasSignal = Boolean(parsedDate || startTime || location);

  const parts: string[] = [title];
  if (parsedDate) parts.push(fmtShortDate(parsedDate));
  if (startTime) {
    const s = startTime.replace(':', '.');
    parts.push(endTime ? `${s}–${endTime.replace(':', '.')}` : s);
  }
  if (location) parts.push(location);

  return {
    title,
    date: parsedDate,
    time: startTime,
    endTime,
    location,
    hasSignal,
    summary: parts.join(' · '),
  };
}
