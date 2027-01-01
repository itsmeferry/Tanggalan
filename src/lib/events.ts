import { formatDateKey, parseDateKey } from '../data/holidays';
import { mixHex, type PaletteDefinition } from '../data/palettes';
import type { DaySummary } from './calendarMath';

/** Kalender lokal: 5 bawaan (personal/work/family/tradition/reminder) + buatan pengguna. */
export type EventCategory = string;
export type EventRepeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'selapan' | 'yearly';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD start date
  time?: string; // HH:mm start time; absent = all-day
  endTime?: string; // HH:mm end time on the same date (optional)
  category: EventCategory;
  repeat: EventRepeat;
  emoji?: string;
  location?: string;
  /** Legacy single reminder (minutes before start), kept in sync with remindersMinutes[0]. */
  reminderMinutes?: number;
  /** Minutes before start to remind; can hold more than one reminder. */
  remindersMinutes?: number[];
  notes?: string;
  /** Occurrence date keys (YYYY-MM-DD) ticked done in Pengingat. */
  completedDates?: string[];
  /** ISO timestamp when moved to Sampah; absent = active event. */
  deletedAt?: string;
  /** End date YYYY-MM-DD for multi-day events; absent = same as date. */
  endDate?: string;
  /** Warna acara pilihan sendiri (hex); absent = ikut warna kalender. */
  color?: string;
  /** Tautan konferensi video (ruang lokal yang bisa dibuka/dibagikan). */
  conferenceUrl?: string;
  /** Lampiran: metadata berkas tersimpan lokal (nama/ukuran/tipe). */
  attachments?: EventAttachment[];
  /** Nama/email undangan, tersimpan lokal + ikut ekspor .ics. */
  invitees?: string[];
  /** Label zona waktu acara, mis. "(GMT+7) Waktu Indonesia Barat". */
  timezone?: string;
}

export interface EventAttachment {
  name: string;
  size?: number;
  type?: string;
}

/** Warna efektif acara: pilihan sendiri menang atas warna kalender. */
export function eventColor(ev: CalendarEvent): string {
  return ev.color ?? calendarMeta(ev.category).solid;
}

/** Warna teks di atas warna efektif acara (kontras dari luminansi). */
export function eventOnColor(ev: CalendarEvent): string {
  if (!ev.color) return calendarMeta(ev.category).onSolid;
  const hex = ev.color.replace('#', '');
  if (hex.length < 6) return '#FFFFFF';
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62 ? '#1B1D2E' : '#FFFFFF';
}

export interface CalendarMeta {
  label: string;
  color: string;
  bg: string;
  solid: string;
  onSolid: string;
}

export interface LocalCalendar {
  id: string;
  label: string;
  /** Warna dasar (hex) kalender; turunan bg/solid dihitung dari sini. */
  color: string;
}

export const CALENDAR_COLOR_OPTIONS = [
  '#4F6DF5', '#F2B63C', '#F0568C', '#39C98E',
  '#35B6E8', '#9B6DF5', '#F5824F', '#5B8C5A',
];

export const DEFAULT_CALENDARS: LocalCalendar[] = [
  { id: 'personal', label: 'Pribadi', color: '#4F6DF5' },
  { id: 'work', label: 'Kerja', color: '#F2B63C' },
  { id: 'family', label: 'Keluarga', color: '#F0568C' },
  { id: 'tradition', label: 'Tradisi', color: '#39C98E' },
  { id: 'reminder', label: 'Pengingat', color: '#35B6E8' },
];

const CALENDARS_KEY = 'tanggalan_calendars_v1';

export function loadCalendars(): { calendars: LocalCalendar[]; defaultId: string } {
  const fallback = { calendars: DEFAULT_CALENDARS, defaultId: 'personal' };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(CALENDARS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { calendars?: LocalCalendar[]; defaultId?: string };
    if (!Array.isArray(parsed.calendars) || parsed.calendars.length === 0) return fallback;
    const calendars = parsed.calendars.filter(
      (c) => c && typeof c.id === 'string' && typeof c.label === 'string' && typeof c.color === 'string'
    );
    if (!calendars.some((c) => c.id === 'personal')) calendars.unshift(DEFAULT_CALENDARS[0]);
    const defaultId = calendars.some((c) => c.id === parsed.defaultId)
      ? (parsed.defaultId as string)
      : 'personal';
    return { calendars, defaultId };
  } catch {
    return fallback;
  }
}

export function saveCalendars(calendars: LocalCalendar[], defaultId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CALENDARS_KEY, JSON.stringify({ calendars, defaultId }));
  } catch {
    // Abaikan kuota; data acara tidak ikut hilang.
  }
}

function metaForCalendar(cal: LocalCalendar): CalendarMeta {
  const preset = DEFAULT_CATEGORY_META[cal.id];
  if (preset && preset.solid.toLowerCase() === cal.color.toLowerCase() && preset.label === cal.label) {
    return preset;
  }
  return {
    label: cal.label,
    color: mixHex(cal.color, '#1E2433', 0.28),
    bg: mixHex(cal.color, '#FFFFFF', 0.82),
    solid: cal.color,
    onSolid: '#FFFFFF',
  };
}

/**
 * Registri meta kalender yang dibaca semua permukaan (grid, agenda, editor,
 * pencarian, drawer). App memanggil setCalendarRegistry setiap daftar
 * kalender berubah lalu me-render ulang, jadi nama/warna baru langsung
 * sinkron di mana-mana tanpa mengubah props tiap komponen.
 */
export const EVENT_CATEGORY_META: Record<string, CalendarMeta> = {};

export function setCalendarRegistry(calendars: LocalCalendar[]): void {
  for (const key of Object.keys(EVENT_CATEGORY_META)) delete EVENT_CATEGORY_META[key];
  for (const cal of calendars) EVENT_CATEGORY_META[cal.id] = metaForCalendar(cal);
  if (!EVENT_CATEGORY_META.personal) {
    EVENT_CATEGORY_META.personal = DEFAULT_CATEGORY_META.personal;
  }
}

export function calendarMeta(id: string): CalendarMeta {
  return EVENT_CATEGORY_META[id] ?? DEFAULT_CATEGORY_META.personal;
}

const DEFAULT_CATEGORY_META: Record<string, CalendarMeta> = {
  personal: { label: 'Pribadi', color: '#3D55C4', bg: '#E1E7FE', solid: '#4F6DF5', onSolid: '#FFFFFF' },
  work: { label: 'Kerja', color: '#9A6B12', bg: '#FEF3C7', solid: '#F2B63C', onSolid: '#3A2A05' },
  family: { label: 'Keluarga', color: '#C22A63', bg: '#FDE3EE', solid: '#F0568C', onSolid: '#FFFFFF' },
  tradition: { label: 'Tradisi', color: '#177A52', bg: '#D9F5E7', solid: '#39C98E', onSolid: '#06301E' },
  reminder: { label: 'Pengingat', color: '#14749C', bg: '#DFF3FC', solid: '#35B6E8', onSolid: '#04303F' },
};

setCalendarRegistry(DEFAULT_CALENDARS);

/** Retensi Sampah: acara terhapus dihapus permanen setelah 30 hari. */
export const TRASH_RETENTION_DAYS = 30;

export function trashDaysRemaining(deletedAt: string, now: Date = new Date()): number {
  const deleted = new Date(deletedAt).getTime();
  if (Number.isNaN(deleted)) return TRASH_RETENTION_DAYS;
  const elapsedDays = Math.floor((now.getTime() - deleted) / 86400000);
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
}

/** Buang permanen isi Sampah yang sudah melewati retensi 30 hari. */
export function purgeExpiredTrash(events: CalendarEvent[], now: Date = new Date()): CalendarEvent[] {
  return events.filter(
    (ev) => !ev.deletedAt || now.getTime() - new Date(ev.deletedAt).getTime() < TRASH_RETENTION_DAYS * 86400000
  );
}

export interface TrashGroup {
  daysRemaining: number;
  events: CalendarEvent[];
}

/** Kelompok Sampah per sisa hari, paling lama tersimpan di bawah. */
export function groupTrashByDaysRemaining(
  trash: CalendarEvent[],
  now: Date = new Date()
): TrashGroup[] {
  const byDays = new Map<number, CalendarEvent[]>();
  for (const ev of trash) {
    const days = trashDaysRemaining(ev.deletedAt ?? now.toISOString(), now);
    const list = byDays.get(days) ?? [];
    list.push(ev);
    byDays.set(days, list);
  }
  return [...byDays.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([daysRemaining, events]) => ({
      daysRemaining,
      events: events.sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? '')),
    }));
}

const STORAGE_KEY = 'tanggalan_events_v1';

const DEFAULT_SEED_EVENTS: CalendarEvent[] = [
  {
    id: 'seed-1',
    title: 'Malam Tahun Baru 2027 bersama keluarga',
    date: '2026-12-31',
    time: '20:00',
    category: 'family',
    repeat: 'none',
    emoji: '🎉',
    notes: 'Makan malam sederhana & refleksi akhir tahun.',
  },
  {
    id: 'seed-2',
    title: 'Evaluasi agenda & target Januari',
    date: '2027-01-04',
    time: '09:00',
    category: 'work',
    repeat: 'none',
    emoji: '📌',
  },
  {
    id: 'seed-3',
    title: 'Rutinan Yasin & Selapanan Weton',
    date: '2027-01-07',
    time: '19:30',
    category: 'tradition',
    repeat: 'selapan',
    emoji: '🌙',
    notes: 'Berulang otomatis setiap 35 hari (selapan).',
  },
];

export function loadEvents(): CalendarEvent[] {
  if (typeof window === 'undefined') return DEFAULT_SEED_EVENTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SEED_EVENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_SEED_EVENTS;
  } catch {
    return DEFAULT_SEED_EVENTS;
  }
}

let saveTimer: number | null = null;
export function saveEventsDebounced(events: CalendarEvent[]): void {
  if (typeof window === 'undefined') return;
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch {
      // Ignore quota errors gracefully
    }
  }, 180);
}

/** Expands events including 35-day Selapan repeats for a given YYYY-MM-DD key. */
export function getEventsForDate(events: CalendarEvent[], dateKey: string): CalendarEvent[] {
  const target = parseDateKey(dateKey);
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());

  const isOccurrenceStart = (ev: CalendarEvent, startUtc: number): boolean => {
    const start = parseDateKey(ev.date);
    const evStartUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    if (startUtc < evStartUtc) return false;
    if (ev.repeat === 'none') return startUtc === evStartUtc;
    const diffDays = Math.round((startUtc - evStartUtc) / 86400000);
    if (ev.repeat === 'daily') return true;
    if (ev.repeat === 'weekly') return diffDays % 7 === 0;
    if (ev.repeat === 'selapan') return diffDays % 35 === 0;
    const cand = new Date(startUtc);
    if (ev.repeat === 'monthly') return cand.getUTCDate() === start.getDate();
    if (ev.repeat === 'yearly') {
      return cand.getUTCDate() === start.getDate() && cand.getUTCMonth() === start.getMonth();
    }
    return false;
  };

  return events
    .filter((ev) => {
      // Acara multi-hari tampil di tiap hari rentangnya (per kejadian).
      let spanDays = 0;
      if (ev.endDate && ev.endDate > ev.date) {
        const end = parseDateKey(ev.endDate);
        const start = parseDateKey(ev.date);
        spanDays = Math.round(
          (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
            Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
            86400000
        );
      }
      for (let back = 0; back <= Math.min(spanDays, 366); back++) {
        if (isOccurrenceStart(ev, targetUtc - back * 86400000)) return true;
      }
      return false;
    })
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'));
}

const MONTH_ALIASES: Record<string, number> = {
  jan: 0, januari: 0, january: 0,
  feb: 1, februari: 1, february: 1,
  mar: 2, maret: 2, march: 2,
  apr: 3, april: 3,
  mei: 4, may: 4,
  jun: 5, juni: 5, june: 5,
  jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, agustus: 7, aug: 7, august: 7,
  sep: 8, september: 8,
  okt: 9, oktober: 9, oct: 9, october: 9,
  nov: 10, november: 10,
  des: 11, desember: 11, dec: 11, december: 11,
};

export function parseNaturalLanguageEvent(
  input: string,
  fallbackDate: Date
): { title: string; date: string; time?: string; repeat: EventRepeat; category: EventCategory } {
  let text = input.trim();
  let date = new Date(fallbackDate.getFullYear(), fallbackDate.getMonth(), fallbackDate.getDate());
  let time: string | undefined;
  let repeat: EventRepeat = 'none';
  let category: EventCategory = 'personal';

  const tagMatch = text.match(/#(kerja|work|keluarga|family|tradisi|tradition|pengingat|reminder|pribadi|personal)/i);
  if (tagMatch) {
    const t = tagMatch[1].toLowerCase();
    if (t === 'kerja' || t === 'work') category = 'work';
    else if (t === 'keluarga' || t === 'family') category = 'family';
    else if (t === 'tradisi' || t === 'tradition') category = 'tradition';
    else if (t === 'pengingat' || t === 'reminder') category = 'reminder';
    text = text.replace(tagMatch[0], '');
  } else if (/selamatan|weton|tahlil|nyadran|yasin|kenduri/i.test(text)) {
    category = 'tradition';
  } else if (/rapat|meeting|deadline|sync|presentasi|kantor/i.test(text)) {
    category = 'work';
  } else if (/keluarga|arisan|ultah|ulang tahun|makan malam/i.test(text)) {
    category = 'family';
  }

  if (/\b(tiap hari|setiap hari|harian|daily)\b/i.test(text)) {
    repeat = 'daily';
    text = text.replace(/\b(tiap hari|setiap hari|harian|daily)\b/gi, '');
  } else if (/\bselapan(an)?\b/i.test(text)) {
    repeat = 'selapan';
    text = text.replace(/\b(repeat\s+)?selapan(an)?\b/gi, '');
  } else if (/\b(tiap minggu|mingguan|weekly)\b/i.test(text)) {
    repeat = 'weekly';
    text = text.replace(/\b(tiap minggu|mingguan|weekly)\b/gi, '');
  } else if (/\b(tiap bulan|bulanan|monthly)\b/i.test(text)) {
    repeat = 'monthly';
    text = text.replace(/\b(tiap bulan|bulanan|monthly)\b/gi, '');
  } else if (/\b(tiap tahun|tahunan|yearly)\b/i.test(text)) {
    repeat = 'yearly';
    text = text.replace(/\b(tiap tahun|tahunan|yearly)\b/gi, '');
  }

  const timeMatch = text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  if (timeMatch) {
    time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
    text = text.replace(timeMatch[0], '');
  } else {
    const jamMatch = text.match(/\b(jam|pukul|at)\s+([01]?\d|2[0-3])\b/i);
    if (jamMatch) {
      time = `${jamMatch[2].padStart(2, '0')}:00`;
      text = text.replace(jamMatch[0], '');
    }
  }

  const isoMatch = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    date = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    text = text.replace(isoMatch[0], '');
  } else {
    if (/\b(besok|sesuk|tomorrow)\b/i.test(text)) {
      date.setDate(date.getDate() + 1);
      text = text.replace(/\b(besok|sesuk|tomorrow)\b/gi, '');
    } else if (/\b(lusa|embesok)\b/i.test(text)) {
      date.setDate(date.getDate() + 2);
      text = text.replace(/\b(lusa|embesok)\b/gi, '');
    } else if (/\b(hari ini|dina iki|today)\b/i.test(text)) {
      text = text.replace(/\b(hari ini|dina iki|today)\b/gi, '');
    } else {
      const dmMatch = text.match(
        /\b(\d{1,2})\s+(jan|januari|january|feb|februari|february|mar|maret|march|apr|april|mei|may|jun|juni|june|jul|juli|july|agu|agt|agustus|aug|august|sep|september|okt|oktober|oct|october|nov|november|des|desember|dec|december)(?:\s+(20\d{2}))?\b/i
      );
      if (dmMatch) {
        const dayNum = Number(dmMatch[1]);
        const monIdx = MONTH_ALIASES[dmMatch[2].toLowerCase()];
        const yearNum = dmMatch[3] ? Number(dmMatch[3]) : fallbackDate.getFullYear();
        date = new Date(yearNum, monIdx, dayNum);
        text = text.replace(dmMatch[0], '');
      }
    }
  }

  const cleanTitle = text.replace(/\s{2,}/g, ' ').trim() || input.trim() || 'Acara Baru';
  return {
    title: cleanTitle,
    date: formatDateKey(date),
    time,
    repeat,
    category,
  };
}

export function exportEventsToIcs(events: CalendarEvent[], filename = 'tanggalan-acara.ics'): void {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tanggalan//com.tanggalan.fsw//ID',
    'CALSCALE:GREGORIAN',
  ];

  for (const ev of events) {
    const dt = ev.date.replace(/-/g, '');
    const uid = `${ev.id}@tanggalan.fsw`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`);
    const endDt = (ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date).replace(/-/g, '');
    if (ev.time) {
      const tm = ev.time.replace(':', '') + '00';
      lines.push(`DTSTART:${dt}T${tm}`);
      if (ev.endTime || endDt !== dt) {
        lines.push(`DTEND:${endDt}T${(ev.endTime ?? ev.time).replace(':', '')}00`);
      }
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dt}`);
      if (endDt !== dt) lines.push(`DTEND;VALUE=DATE:${endDt}`);
    }
    if (ev.conferenceUrl) lines.push(`URL:${ev.conferenceUrl}`);
    for (const person of ev.invitees ?? []) {
      lines.push(`ATTENDEE;CN=${person.replace(/[,;]/g, ' ')}:mailto:${person.includes('@') ? person : 'undangan@tanggalan.local'}`);
    }
    for (const att of ev.attachments ?? []) {
      lines.push(`ATTACH;FILENAME=${att.name.replace(/[,;]/g, ' ')}:tanggalan-lampiran:${encodeURIComponent(att.name)}`);
    }
    if (ev.location) lines.push(`LOCATION:${ev.location.replace(/,/g, '\\,')}`);
    if (ev.repeat === 'daily') lines.push('RRULE:FREQ=DAILY');
    if (ev.repeat === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
    if (ev.repeat === 'monthly') lines.push('RRULE:FREQ=MONTHLY');
    if (ev.repeat === 'yearly') lines.push('RRULE:FREQ=YEARLY');
    if (ev.repeat === 'selapan') lines.push('RRULE:FREQ=DAILY;INTERVAL=35');
    const summaryText = ev.emoji ? `${ev.emoji} ${ev.title}` : ev.title;
    lines.push(`SUMMARY:${summaryText.replace(/,/g, '\\,')}`);
    if (ev.notes) lines.push(`DESCRIPTION:${ev.notes.replace(/\n/g, '\\n')}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseIcsEvents(icsText: string): CalendarEvent[] {
  const blocks = icsText.split(/BEGIN:VEVENT/i).slice(1);
  const parsed: CalendarEvent[] = [];
  for (const block of blocks) {
    const endIdx = block.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const summaryMatch = body.match(/SUMMARY[^:]*:([^\r\n]+)/i);
    const dtStartMatch = body.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/i);
    if (!summaryMatch || !dtStartMatch) continue;
    const descMatch = body.match(/DESCRIPTION[^:]*:([^\r\n]+)/i);
    const locMatch = body.match(/LOCATION[^:]*:([^\r\n]+)/i);
    const dtEndMatch = body.match(/DTEND[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/i);
    const urlMatch = body.match(/^URL[^:]*:(https?:\/\/[^\r\n]+)/im);
    const invitees = [...body.matchAll(/ATTENDEE[^:\r\n]*CN=([^;:\r\n]+)/gi)].map((m) => m[1].trim());
    const rruleMatch = body.match(/RRULE:([^\r\n]+)/i);
    let repeat: EventRepeat = 'none';
    if (rruleMatch) {
      const r = rruleMatch[1].toUpperCase();
      if (r.includes('INTERVAL=35')) repeat = 'selapan';
      else if (r.includes('DAILY')) repeat = 'daily';
      else if (r.includes('WEEKLY')) repeat = 'weekly';
      else if (r.includes('MONTHLY')) repeat = 'monthly';
      else if (r.includes('YEARLY')) repeat = 'yearly';
    }
    parsed.push({
      id: `ics-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: summaryMatch[1].replace(/\\,/g, ',').trim(),
      date: `${dtStartMatch[1]}-${dtStartMatch[2]}-${dtStartMatch[3]}`,
      time: dtStartMatch[4] && dtStartMatch[5] ? `${dtStartMatch[4]}:${dtStartMatch[5]}` : undefined,
      endTime: dtEndMatch?.[4] && dtEndMatch?.[5] ? `${dtEndMatch[4]}:${dtEndMatch[5]}` : undefined,
      endDate:
        dtEndMatch && `${dtEndMatch[1]}-${dtEndMatch[2]}-${dtEndMatch[3]}` > `${dtStartMatch[1]}-${dtStartMatch[2]}-${dtStartMatch[3]}`
          ? `${dtEndMatch[1]}-${dtEndMatch[2]}-${dtEndMatch[3]}`
          : undefined,
      conferenceUrl: urlMatch ? urlMatch[1].trim() : undefined,
      invitees: invitees.length > 0 ? invitees : undefined,
      location: locMatch ? locMatch[1].replace(/\\,/g, ',').trim() : undefined,
      category: 'personal',
      repeat,
      notes: descMatch ? descMatch[1].replace(/\\n/g, '\n').trim() : undefined,
    });
  }
  return parsed;
}

/**
 * Renders a crisp 1080×1350 WhatsApp-ready PNG summary card in either Light or Dark mode.
 */
export function exportWhatsAppCardPng(
  summary: DaySummary,
  palette: PaletteDefinition,
  holidayNames: string[],
  events: CalendarEvent[],
  monthName: string,
  mode: 'light' | 'dark' = 'light'
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = mode === 'dark';
  const bg = isDark ? mixHex('#0E1117', palette.primary, 0.14) : palette.surface;
  const cardBg = isDark ? mixHex('#151A23', palette.primary, 0.18) : '#FFFFFF';
  const tonalBg = isDark ? mixHex('#1E2532', palette.primary, 0.22) : palette.surface;
  const prim = isDark ? mixHex(palette.primary, '#FFFFFF', 0.48) : palette.primary;
  const pillBg = isDark ? mixHex(palette.primary, '#11161F', 0.56) : palette.primaryContainer;
  const textMain = isDark ? '#F1F5F9' : palette.onSurface;
  const textMuted = isDark ? '#A6B1C2' : '#4B5563';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  roundRect(ctx, 64, 64, 952, 1222, 64);
  ctx.fillStyle = cardBg;
  ctx.fill();

  roundRect(ctx, 120, 128, 430, 62, 31);
  ctx.fillStyle = pillBg;
  ctx.fill();
  ctx.fillStyle = prim;
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`TANGGALAN · ${palette.region}`, 152, 168);

  ctx.fillStyle = prim;
  ctx.font = '800 230px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(String(summary.date.getDate()).padStart(2, '0'), 112, 415);

  roundRect(ctx, 120, 456, 110, 16, 8);
  ctx.fillStyle = palette.secondary;
  ctx.fill();
  roundRect(ctx, 248, 456, 72, 16, 8);
  ctx.fillStyle = pillBg;
  ctx.fill();
  roundRect(ctx, 338, 456, 44, 16, 8);
  ctx.fillStyle = palette.tertiary;
  ctx.fill();

  ctx.fillStyle = textMain;
  ctx.font = '700 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${summary.javanese.weton}`, 120, 548);
  ctx.font = '500 36px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = textMuted;
  ctx.fillText(`${monthName} ${summary.date.getFullYear()}`, 120, 606);

  roundRect(ctx, 112, 668, 856, 210, 36);
  ctx.fillStyle = tonalBg;
  ctx.fill();

  ctx.fillStyle = prim;
  ctx.font = '700 26px "DM Sans", system-ui, sans-serif';
  ctx.fillText('HIJRIAH', 156, 730);
  ctx.fillText('JAWA & WETON', 540, 730);

  ctx.fillStyle = textMain;
  ctx.font = '700 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${summary.hijri.day} ${summary.hijri.monthName}`, 156, 784);
  ctx.fillText(`${summary.javanese.day} ${summary.javanese.sasiName}`, 540, 784);

  ctx.fillStyle = textMuted;
  ctx.font = '500 28px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${summary.hijri.year} H`, 156, 830);
  ctx.fillText(`Neptu ${summary.javanese.neptuTotal} · ${summary.javanese.wuku}`, 540, 830);

  let cursorY = 948;
  ctx.fillStyle = textMain;
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Ringkasan Hari', 120, cursorY);
  cursorY += 52;

  const lines: string[] = [
    ...holidayNames.map((n) => `Libur: ${n}`),
    ...summary.hijri.fastingTags.map((t) => `Sunnah: ${t}`),
    ...events.slice(0, 3).map((e) => `${e.emoji ? e.emoji + ' ' : ''}${e.time ? e.time + ' · ' : ''}${e.title}`),
  ];
  if (lines.length === 0) {
    lines.push(`${summary.javanese.pranataMangsa.name} — ${summary.javanese.pranataMangsa.season}`);
    lines.push(`Pancasuda: ${summary.javanese.pancasuda.name}`);
  }

  ctx.font = '500 30px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = textMuted;
  for (const line of lines.slice(0, 5)) {
    ctx.fillText(line.slice(0, 52), 120, cursorY);
    cursorY += 48;
  }

  ctx.fillStyle = prim;
  ctx.font = '600 26px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Every Month, a New Mood. Every Day, Connected.', 120, 1218);

  const link = document.createElement('a');
  link.download = `tanggalan-${summary.dateKey}-${mode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
