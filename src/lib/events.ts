import { formatDateKey, parseDateKey } from '../data/holidays';
import type { PaletteDefinition } from '../data/palettes';
import type { DaySummary } from './calendarMath';

export type EventCategory = 'personal' | 'work' | 'family' | 'tradition' | 'reminder';
export type EventRepeat = 'none' | 'weekly' | 'monthly' | 'selapan' | 'yearly';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD start date
  time?: string; // HH:mm
  category: EventCategory;
  repeat: EventRepeat;
  notes?: string;
}

export const EVENT_CATEGORY_META: Record<
  EventCategory,
  { label: string; color: string; bg: string }
> = {
  personal: { label: 'Pribadi', color: '#0F766E', bg: '#CCFBF1' },
  work: { label: 'Kerja', color: '#1E40AF', bg: '#DBEAFE' },
  family: { label: 'Keluarga', color: '#B45309', bg: '#FEF3C7' },
  tradition: { label: 'Tradisi', color: '#78350F', bg: '#FDE68A' },
  reminder: { label: 'Pengingat', color: '#9F1239', bg: '#FFE4E6' },
};

const STORAGE_KEY = 'tanggalan_events_v1';

const DEFAULT_SEED_EVENTS: CalendarEvent[] = [
  {
    id: 'seed-1',
    title: 'Malam Tahun Baru 2027 bersama keluarga',
    date: '2026-12-31',
    time: '20:00',
    category: 'family',
    repeat: 'none',
    notes: 'Makan malam sederhana & refleksi akhir tahun.',
  },
  {
    id: 'seed-2',
    title: 'Evaluasi agenda & target Januari',
    date: '2027-01-04',
    time: '09:00',
    category: 'work',
    repeat: 'none',
  },
  {
    id: 'seed-3',
    title: 'Rutinan Yasin & Selapanan Weton',
    date: '2027-01-07',
    time: '19:30',
    category: 'tradition',
    repeat: 'selapan',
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

  return events
    .filter((ev) => {
      if (ev.date === dateKey) return true;
      if (ev.repeat === 'none') return false;
      const start = parseDateKey(ev.date);
      const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
      if (targetUtc < startUtc) return false;
      const diffDays = Math.round((targetUtc - startUtc) / 86400000);
      if (ev.repeat === 'weekly') return diffDays % 7 === 0;
      if (ev.repeat === 'selapan') return diffDays % 35 === 0;
      if (ev.repeat === 'monthly') return target.getDate() === start.getDate();
      if (ev.repeat === 'yearly') {
        return target.getDate() === start.getDate() && target.getMonth() === start.getMonth();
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

/**
 * Deterministic offline-first natural-language quick add parser (ID / JV / EN).
 * Supports phrases like "Rapat tim besok 09:00 #kerja", "Selamatan 15 Jan 19:30 selapan".
 */
export function parseNaturalLanguageEvent(
  input: string,
  fallbackDate: Date
): { title: string; date: string; time?: string; repeat: EventRepeat; category: EventCategory } {
  let text = input.trim();
  let date = new Date(fallbackDate.getFullYear(), fallbackDate.getMonth(), fallbackDate.getDate());
  let time: string | undefined;
  let repeat: EventRepeat = 'none';
  let category: EventCategory = 'personal';

  // Category hashtags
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

  // Repeat keywords
  if (/\bselapan(an)?\b/i.test(text)) {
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

  // Explicit time HH:mm or HH.mm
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

  // Explicit ISO date YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    date = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    text = text.replace(isoMatch[0], '');
  } else {
    // Relative keywords
    if (/\b(besok|sesuk|tomorrow)\b/i.test(text)) {
      date.setDate(date.getDate() + 1);
      text = text.replace(/\b(besok|sesuk|tomorrow)\b/gi, '');
    } else if (/\b(lusa|embesok)\b/i.test(text)) {
      date.setDate(date.getDate() + 2);
      text = text.replace(/\b(lusa|embesok)\b/gi, '');
    } else if (/\b(hari ini|dina iki|today)\b/i.test(text)) {
      text = text.replace(/\b(hari ini|dina iki|today)\b/gi, '');
    } else {
      // Day + Month name (e.g., "15 Jan" or "15 Januari 2027")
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

/** RFC 5545 .ics export */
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
    if (ev.time) {
      const tm = ev.time.replace(':', '') + '00';
      lines.push(`DTSTART:${dt}T${tm}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dt}`);
    }
    if (ev.repeat === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
    if (ev.repeat === 'monthly') lines.push('RRULE:FREQ=MONTHLY');
    if (ev.repeat === 'yearly') lines.push('RRULE:FREQ=YEARLY');
    if (ev.repeat === 'selapan') lines.push('RRULE:FREQ=DAILY;INTERVAL=35');
    lines.push(`SUMMARY:${ev.title.replace(/,/g, '\\,')}`);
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

/** Basic RFC 5545 .ics parser */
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
    const rruleMatch = body.match(/RRULE:([^\r\n]+)/i);
    let repeat: EventRepeat = 'none';
    if (rruleMatch) {
      const r = rruleMatch[1].toUpperCase();
      if (r.includes('INTERVAL=35')) repeat = 'selapan';
      else if (r.includes('WEEKLY')) repeat = 'weekly';
      else if (r.includes('MONTHLY')) repeat = 'monthly';
      else if (r.includes('YEARLY')) repeat = 'yearly';
    }
    parsed.push({
      id: `ics-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: summaryMatch[1].replace(/\\,/g, ',').trim(),
      date: `${dtStartMatch[1]}-${dtStartMatch[2]}-${dtStartMatch[3]}`,
      time: dtStartMatch[4] && dtStartMatch[5] ? `${dtStartMatch[4]}:${dtStartMatch[5]}` : undefined,
      category: 'personal',
      repeat,
      notes: descMatch ? descMatch[1].replace(/\\n/g, '\n').trim() : undefined,
    });
  }
  return parsed;
}

/** Renders a crisp 1080×1350 WhatsApp-ready PNG summary card via HTML5 Canvas. */
export function exportWhatsAppCardPng(
  summary: DaySummary,
  palette: PaletteDefinition,
  holidayNames: string[],
  events: CalendarEvent[],
  monthName: string
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Soft surface background
  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, 0, 1080, 1350);

  // Decorative squircle hero card
  roundRect(ctx, 64, 64, 952, 1222, 64);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Top header pill strip
  roundRect(ctx, 120, 128, 320, 62, 31);
  ctx.fillStyle = palette.primaryContainer;
  ctx.fill();
  ctx.fillStyle = palette.primary;
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`TANGGALAN · ${palette.region}`, 152, 169);

  // Giant Gregorian date numeral
  ctx.fillStyle = palette.primary;
  ctx.font = '800 230px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(String(summary.date.getDate()).padStart(2, '0'), 112, 415);

  // Segmented accent bar
  roundRect(ctx, 120, 456, 110, 16, 8);
  ctx.fillStyle = palette.secondary;
  ctx.fill();
  roundRect(ctx, 248, 456, 72, 16, 8);
  ctx.fillStyle = palette.primaryContainer;
  ctx.fill();
  roundRect(ctx, 338, 456, 44, 16, 8);
  ctx.fillStyle = palette.tertiary;
  ctx.fill();

  // Day + Month Year
  ctx.fillStyle = palette.onSurface;
  ctx.font = '700 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${summary.javanese.weton}`, 120, 548);
  ctx.font = '500 36px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#4B5563';
  ctx.fillText(`${monthName} ${summary.date.getFullYear()}`, 120, 606);

  // Dual Calendar tonal card
  roundRect(ctx, 112, 668, 856, 210, 36);
  ctx.fillStyle = palette.surface;
  ctx.fill();

  ctx.fillStyle = palette.primary;
  ctx.font = '700 26px "DM Sans", system-ui, sans-serif';
  ctx.fillText('HIJRIAH', 156, 730);
  ctx.fillText('JAWA & WETON', 540, 730);

  ctx.fillStyle = palette.onSurface;
  ctx.font = '700 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${summary.hijri.day} ${summary.hijri.monthName}`, 156, 784);
  ctx.fillText(`${summary.javanese.day} ${summary.javanese.sasiName}`, 540, 784);

  ctx.fillStyle = '#4B5563';
  ctx.font = '500 28px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${summary.hijri.year} H`, 156, 830);
  ctx.fillText(`Neptu ${summary.javanese.neptuTotal} · ${summary.javanese.wuku}`, 540, 830);

  // Highlights / holidays / events
  let cursorY = 948;
  ctx.fillStyle = palette.onSurface;
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Ringkasan Hari', 120, cursorY);
  cursorY += 52;

  const lines: string[] = [
    ...holidayNames.map((n) => `Libur: ${n}`),
    ...summary.hijri.fastingTags.map((t) => `Sunnah: ${t}`),
    ...events.slice(0, 3).map((e) => `${e.time ? e.time + ' · ' : ''}${e.title}`),
  ];
  if (lines.length === 0) {
    lines.push(`${summary.javanese.pranataMangsa.name} — ${summary.javanese.pranataMangsa.season}`);
    lines.push(`Pancasuda: ${summary.javanese.pancasuda.name}`);
  }

  ctx.font = '500 30px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#374151';
  for (const line of lines.slice(0, 5)) {
    ctx.fillText(line.slice(0, 50), 120, cursorY);
    cursorY += 48;
  }

  // Footer tagline
  ctx.fillStyle = palette.primary;
  ctx.font = '600 26px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Every Month, a New Mood. Every Day, Connected.', 120, 1218);

  const link = document.createElement('a');
  link.download = `tanggalan-${summary.dateKey}.png`;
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
