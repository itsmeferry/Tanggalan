import { formatDateKey, parseDateKey } from '../data/holidays';
import { mixHex, type PaletteDefinition } from '../data/palettes';
import type { DaySummary } from './calendarMath';

/** Kalender lokal: 5 bawaan (personal/work/family/tradition/reminder) + buatan pengguna. */
export type EventCategory = string;
export type EventRepeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'selapan' | 'yearly';

/**
 * Aturan pengulangan yang bisa diperluas (fondasi data, belum ada UI-nya).
 * `repeat` lama tetap dipertahankan dan disinkronkan dengan `freq` supaya
 * data versi lama maupun baru sama-sama terbaca (kompatibel mundur).
 * - `interval`: tiap N satuan freq (selapan = tiap 35*interval hari).
 * - `endDate`: tanggal mulai kejadian terakhir yang masih tampil (inklusif).
 * - `count`: jumlah kejadian sejak tanggal mulai, termasuk yang dikecualikan
 *   (sesuai semantik COUNT pada RRULE iCalendar).
 * - `exceptions`: tanggal mulai kejadian (YYYY-MM-DD) yang dilewati (EXDATE).
 * Field tak dikenal di dalam rule dipertahankan apa adanya saat migrasi/edit.
 */
export interface RecurrenceRule {
  freq?: EventRepeat;
  interval?: number;
  endDate?: string;
  count?: number;
  exceptions?: string[];
  [key: string]: unknown;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD start date
  time?: string; // HH:mm start time; absent = all-day
  endTime?: string; // HH:mm end time on the same date (optional)
  category: EventCategory;
  repeat: EventRepeat;
  emoji?: string;
  /** ID stiker vektor SVG ringan opsional dari pustaka lokal (TGL-009). */
  stickerId?: string;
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
  /**
   * Identitas stabil lintas ekspor/impor/sinkronisasi. Data lama tanpa uid
   * dimigrasikan menjadi `${id}@tanggalan.fsw` (sama seperti UID .ics lama),
   * jadi tidak berubah antar-migrasi. Opsional agar data lama tetap valid.
   */
  uid?: string;
  /** Asal acara: 'local' (dibuat di Tanggalan) atau 'ics' (hasil impor). */
  source?: string;
  /** ID/UID dari sistem luar (mis. UID .ics) untuk dedupe impor ulang. */
  externalId?: string;
  /** ISO timestamp perubahan terakhir; absent pada data lama, tidak dikarang saat migrasi. */
  updatedAt?: string;
  /** Aturan pengulangan extensible; `repeat` lama tetap jadi cermin `freq`. */
  recurrence?: RecurrenceRule;
}

export interface EventAttachment {
  /** Referensi stabil lampiran (untuk penyimpanan berkas kelak); data lama diisi saat migrasi. */
  id?: string;
  name: string;
  size?: number;
  type?: string;
}

/** Warna efektif acara: pilihan sendiri menang atas warna kalender. */
export function eventColor(ev: CalendarEvent): string {
  return ev.color ?? calendarMeta(ev.category).solid;
}

/** Warna teks di atas warna solid kartu acara — seragam putih bersih (TGL-036). */
export function eventOnColor(_ev: CalendarEvent): string {
  return '#FFFFFF';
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
  /** Identitas stabil kalender; data lama dimigrasikan dari id. Opsional = kompatibel mundur. */
  uid?: string;
  /** Asal kalender: 'local' atau sumber luar kelak. */
  source?: string;
  /** ID kalender di sistem luar, bila ada. */
  externalId?: string;
  /** ISO timestamp perubahan terakhir; absent pada data lama. */
  updatedAt?: string;
}

export const CALENDAR_COLOR_OPTIONS = [
  '#4F6DF5', '#C88A00', '#D93B77', '#0E966C',
  '#0E84B8', '#7850D9', '#D1562A', '#477A46',
];

export const DEFAULT_CALENDARS: LocalCalendar[] = [
  { id: 'personal', label: 'Pribadi', color: '#4F6DF5' },
  { id: 'work', label: 'Kerja', color: '#C88A00' },
  { id: 'family', label: 'Keluarga', color: '#D93B77' },
  { id: 'tradition', label: 'Tradisi', color: '#0E966C' },
  { id: 'reminder', label: 'Pengingat', color: '#0E84B8' },
];

const CALENDARS_KEY = 'tanggalan_calendars_v1';

/* ------------------------------------------------------------------ */
/* Validasi + migrasi data tersimpan (fondasi data, kompatibel mundur) */
/* ------------------------------------------------------------------ */

const REPEAT_VALUES: EventRepeat[] = ['none', 'daily', 'weekly', 'monthly', 'selapan', 'yearly'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function nonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/** YYYY-MM-DD yang benar-benar ada di kalender (2027-02-30 ditolak). */
export function isValidDateKey(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function isValidTime(v: unknown): v is string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

function isValidTimestamp(v: unknown): v is string {
  return nonEmptyString(v) && !Number.isNaN(new Date(v).getTime());
}

/** Hash deterministik pendek untuk id turunan yang stabil antar-migrasi. */
function stableHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export interface MigrationResult<T> {
  items: T[];
  /** Entri yang tidak bisa diselamatkan sama sekali (mis. tanpa tanggal valid). */
  dropped: number;
  /** Nilai lama yang terpaksa diubah/dibuang karena tidak valid. Penambahan field baru tidak dihitung. */
  repaired: number;
}

function migrateRecurrence(
  raw: unknown,
  fallbackFreq: EventRepeat,
  startDate: string
): { rule?: RecurrenceRule; repaired: number } {
  if (raw === undefined) return { repaired: 0 };
  if (!isRecord(raw)) return { repaired: 1 };
  let repaired = 0;
  const rule: RecurrenceRule = { ...raw }; // field tak dikenal dipertahankan
  if (rule.freq !== undefined && !REPEAT_VALUES.includes(rule.freq as EventRepeat)) {
    delete rule.freq;
    repaired++;
  }
  if (rule.freq === undefined) rule.freq = fallbackFreq;
  if (rule.interval !== undefined) {
    if (typeof rule.interval !== 'number' || !Number.isInteger(rule.interval) || rule.interval < 1) {
      delete rule.interval;
      repaired++;
    }
  }
  if (rule.count !== undefined) {
    if (typeof rule.count !== 'number' || !Number.isInteger(rule.count) || rule.count < 1) {
      delete rule.count;
      repaired++;
    }
  }
  if (rule.endDate !== undefined && (!isValidDateKey(rule.endDate) || rule.endDate < startDate)) {
    delete rule.endDate;
    repaired++;
  }
  if (rule.exceptions !== undefined) {
    if (!Array.isArray(rule.exceptions)) {
      delete rule.exceptions;
      repaired++;
    } else {
      const clean = [...new Set(rule.exceptions.filter(isValidDateKey))].sort();
      if (clean.length !== rule.exceptions.length) repaired++;
      if (clean.length > 0) rule.exceptions = clean;
      else delete rule.exceptions;
    }
  }
  return { rule, repaired };
}

function migrateAttachments(
  raw: unknown,
  eventId: string
): { attachments?: EventAttachment[]; repaired: number } {
  if (raw === undefined) return { repaired: 0 };
  if (!Array.isArray(raw)) return { repaired: 1 };
  let repaired = 0;
  const seenIds = new Set<string>();
  const attachments: EventAttachment[] = [];
  raw.forEach((item, idx) => {
    if (!isRecord(item) || !nonEmptyString(item.name)) {
      repaired++;
      return;
    }
    const att: Record<string, unknown> = { ...item }; // field tak dikenal dipertahankan
    if (att.size !== undefined && (typeof att.size !== 'number' || !(att.size >= 0))) {
      delete att.size;
      repaired++;
    }
    if (att.type !== undefined && typeof att.type !== 'string') {
      delete att.type;
      repaired++;
    }
    if (!nonEmptyString(att.id) || seenIds.has(att.id)) {
      // Referensi stabil: diturunkan dari acara+posisi+nama, sama di migrasi berikutnya.
      let id = `att-${stableHash(`${eventId}|${idx}|${item.name}|${String(item.size ?? '')}`)}`;
      let n = 2;
      while (seenIds.has(id)) id = `att-${stableHash(`${eventId}|${idx}|${item.name}`)}-${n++}`;
      att.id = id;
    }
    seenIds.add(att.id as string);
    attachments.push(att as unknown as EventAttachment);
  });
  return { attachments: attachments.length > 0 ? attachments : undefined, repaired };
}

/**
 * Migrasi daftar acara tersimpan (format lama apa pun) ke skema sekarang.
 * Longgar dan tidak merusak: field tak dikenal dipertahankan, field baru
 * (uid/source/recurrence/id lampiran) diisi turunan stabil, hanya nilai yang
 * benar-benar tidak valid yang diperbaiki/dibuang dan dihitung di
 * `repaired`/`dropped` supaya pemanggil bisa membackup data mentah dulu.
 */
export function migrateStoredEvents(input: unknown): MigrationResult<CalendarEvent> {
  if (!Array.isArray(input)) return { items: [], dropped: 0, repaired: 0 };
  let dropped = 0;
  let repaired = 0;
  const seenIds = new Set<string>();
  const seenUids = new Set<string>();
  const items: CalendarEvent[] = [];

  input.forEach((raw, idx) => {
    if (!isRecord(raw) || !isValidDateKey(raw.date)) {
      dropped++;
      return;
    }
    const out: Record<string, unknown> = { ...raw }; // field tak dikenal dipertahankan
    if (!nonEmptyString(out.title)) {
      out.title = '(Tanpa judul)';
      repaired++;
    }
    if (!nonEmptyString(out.id)) {
      out.id = `legacy-${idx + 1}-${stableHash(`${String(out.title)}|${raw.date}|${String(raw.time ?? '')}`)}`;
      repaired++;
    }
    if (seenIds.has(out.id as string)) {
      let n = 2;
      while (seenIds.has(`${out.id as string}-${n}`)) n++;
      out.id = `${out.id as string}-${n}`;
      repaired++;
    }
    seenIds.add(out.id as string);
    if (!nonEmptyString(out.category)) {
      out.category = 'personal';
      repaired++;
    }
    let repeat: EventRepeat = 'none';
    if (REPEAT_VALUES.includes(raw.repeat as EventRepeat)) repeat = raw.repeat as EventRepeat;
    else if (raw.repeat !== undefined) repaired++;
    const rec = migrateRecurrence(raw.recurrence, repeat, raw.date);
    repaired += rec.repaired;
    if (rec.rule) {
      out.recurrence = rec.rule;
      repeat = rec.rule.freq ?? repeat; // repeat lama jadi cermin freq
    } else {
      delete out.recurrence;
    }
    out.repeat = repeat;

    for (const key of ['time', 'endTime'] as const) {
      if (out[key] !== undefined && !isValidTime(out[key])) {
        delete out[key];
        repaired++;
      }
    }
    if (out.endDate !== undefined && (!isValidDateKey(out.endDate) || out.endDate < raw.date)) {
      delete out.endDate;
      repaired++;
    }
    for (const key of [
      'emoji', 'stickerId', 'location', 'notes', 'color', 'conferenceUrl', 'timezone',
      'uid', 'source', 'externalId',
    ] as const) {
      if (out[key] !== undefined && !nonEmptyString(out[key])) {
        delete out[key];
        repaired++;
      }
    }
    for (const key of ['deletedAt', 'updatedAt'] as const) {
      if (out[key] !== undefined && !isValidTimestamp(out[key])) {
        delete out[key];
        repaired++;
      }
    }
    // Pengingat: gabungkan legacy tunggal + daftar, bersihkan, sinkronkan.
    const reminderValues: number[] = [];
    if (Array.isArray(raw.remindersMinutes)) {
      for (const v of raw.remindersMinutes) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) reminderValues.push(Math.round(v));
        else repaired++;
      }
    } else if (raw.remindersMinutes !== undefined) repaired++;
    if (typeof raw.reminderMinutes === 'number' && raw.reminderMinutes >= 0) {
      reminderValues.push(Math.round(raw.reminderMinutes));
    } else if (raw.reminderMinutes !== undefined) repaired++;
    const reminders = [...new Set(reminderValues)].sort((a, b) => a - b);
    if (reminders.length > 0) {
      out.remindersMinutes = reminders;
      out.reminderMinutes = reminders[0];
    } else {
      delete out.remindersMinutes;
      delete out.reminderMinutes;
    }
    if (out.completedDates !== undefined) {
      if (!Array.isArray(out.completedDates)) {
        delete out.completedDates;
        repaired++;
      } else {
        const clean = [...new Set(out.completedDates.filter(isValidDateKey))].sort();
        if (clean.length !== out.completedDates.length) repaired++;
        if (clean.length > 0) out.completedDates = clean;
        else delete out.completedDates;
      }
    }
    if (out.invitees !== undefined) {
      if (!Array.isArray(out.invitees)) {
        delete out.invitees;
        repaired++;
      } else {
        const clean = out.invitees.filter(nonEmptyString);
        if (clean.length !== out.invitees.length) repaired++;
        if (clean.length > 0) out.invitees = clean;
        else delete out.invitees;
      }
    }
    const att = migrateAttachments(raw.attachments, out.id as string);
    repaired += att.repaired;
    if (att.attachments) out.attachments = att.attachments;
    else delete out.attachments;

    // Identitas stabil: uid lama dipertahankan; yang belum ada diturunkan dari
    // id (sama seperti UID .ics versi lama), source bawaan 'local'.
    // updatedAt TIDAK dikarang saat migrasi.
    if (!nonEmptyString(out.uid) || seenUids.has(out.uid)) {
      if (nonEmptyString(out.uid)) repaired++;
      out.uid = `${out.id as string}@tanggalan.fsw`;
    }
    seenUids.add(out.uid as string);
    if (!nonEmptyString(out.source)) out.source = 'local';

    items.push(out as unknown as CalendarEvent);
  });

  return { items, dropped, repaired };
}

export interface ParsedStoredEvents extends MigrationResult<CalendarEvent> {
  /** false = teks tersimpan rusak/bukan daftar; pemanggil wajib membackup, bukan menimpa. */
  ok: boolean;
}

export function parseStoredEvents(raw: string | null): ParsedStoredEvents {
  if (raw === null) return { items: [], dropped: 0, repaired: 0, ok: true };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { items: [], dropped: 0, repaired: 0, ok: false };
    return { ...migrateStoredEvents(parsed), ok: true };
  } catch {
    return { items: [], dropped: 0, repaired: 0, ok: false };
  }
}

/** Migrasi daftar kalender tersimpan; field tak dikenal dipertahankan. */
export function migrateStoredCalendars(input: unknown): MigrationResult<LocalCalendar> {
  if (!Array.isArray(input)) return { items: [], dropped: 0, repaired: 0 };
  let dropped = 0;
  let repaired = 0;
  const seen = new Set<string>();
  const items: LocalCalendar[] = [];
  for (const raw of input) {
    if (!isRecord(raw) || !nonEmptyString(raw.id) || seen.has(raw.id)) {
      dropped++;
      continue;
    }
    seen.add(raw.id);
    const out: Record<string, unknown> = { ...raw };
    if (!nonEmptyString(out.label)) {
      out.label = raw.id;
      repaired++;
    }
    if (!nonEmptyString(out.color)) {
      out.color = DEFAULT_CALENDARS[0].color;
      repaired++;
    }
    for (const key of ['uid', 'source', 'externalId'] as const) {
      if (out[key] !== undefined && !nonEmptyString(out[key])) {
        delete out[key];
        repaired++;
      }
    }
    if (out.updatedAt !== undefined && !isValidTimestamp(out.updatedAt)) {
      delete out.updatedAt;
      repaired++;
    }
    if (!nonEmptyString(out.uid)) out.uid = `cal-${raw.id}@tanggalan.fsw`;
    if (!nonEmptyString(out.source)) out.source = 'local';
    items.push(out as unknown as LocalCalendar);
  }
  return { items, dropped, repaired };
}

/**
 * Simpan salinan mentah sebelum data lama ditulis ulang hasil migrasi yang
 * membuang/memperbaiki sesuatu. Gagal backup = penulisan berikutnya diblokir,
 * supaya kegagalan migrasi tidak pernah menghapus data pengguna.
 */
function backupRawStorage(key: string, raw: string): boolean {
  try {
    const backupKey = `${key}_backup`;
    const existing = window.localStorage.getItem(backupKey);
    if (existing === raw) return true;
    window.localStorage.setItem(existing === null ? backupKey : `${backupKey}_${Date.now()}`, raw);
    return true;
  } catch {
    return false;
  }
}

let calendarsSaveBlocked = false;

export function loadCalendars(): { calendars: LocalCalendar[]; defaultId: string } {
  const fallback = { calendars: DEFAULT_CALENDARS, defaultId: 'personal' };
  if (typeof window === 'undefined') return fallback;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CALENDARS_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.calendars) || parsed.calendars.length === 0) {
      throw new Error('format kalender tidak dikenal');
    }
    const migrated = migrateStoredCalendars(parsed.calendars);
    if (migrated.items.length === 0) throw new Error('tidak ada kalender valid');
    if ((migrated.dropped > 0 || migrated.repaired > 0) && !backupRawStorage(CALENDARS_KEY, raw)) {
      calendarsSaveBlocked = true;
    }
    const calendars = migrated.items;
    if (!calendars.some((c) => c.id === 'personal')) calendars.unshift(DEFAULT_CALENDARS[0]);
    const defaultId = calendars.some((c) => c.id === parsed.defaultId)
      ? (parsed.defaultId as string)
      : 'personal';
    return { calendars, defaultId };
  } catch {
    // Data rusak tidak ditimpa: backup dulu; bila backup gagal, blokir simpan.
    if (raw !== null && !backupRawStorage(CALENDARS_KEY, raw)) calendarsSaveBlocked = true;
    return fallback;
  }
}

export function saveCalendars(calendars: LocalCalendar[], defaultId: string): void {
  if (typeof window === 'undefined' || calendarsSaveBlocked) return;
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
  work: { label: 'Kerja', color: '#8F6200', bg: '#FEF3C7', solid: '#C88A00', onSolid: '#FFFFFF' },
  family: { label: 'Keluarga', color: '#B02559', bg: '#FDE3EE', solid: '#D93B77', onSolid: '#FFFFFF' },
  tradition: { label: 'Tradisi', color: '#0B6E4F', bg: '#D9F5E7', solid: '#0E966C', onSolid: '#FFFFFF' },
  reminder: { label: 'Pengingat', color: '#0A648C', bg: '#DFF3FC', solid: '#0E84B8', onSolid: '#FFFFFF' },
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

let eventsSaveBlocked = false;

export function loadEvents(): CalendarEvent[] {
  if (typeof window === 'undefined') return DEFAULT_SEED_EVENTS;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return DEFAULT_SEED_EVENTS;
  }
  if (!raw) return DEFAULT_SEED_EVENTS;
  const parsed = parseStoredEvents(raw);
  if (!parsed.ok) {
    // Data tersimpan rusak: jangan tampilkan seed dan jangan timpa.
    // Backup mentahnya; bila backup gagal, blokir semua penulisan sesi ini.
    if (!backupRawStorage(STORAGE_KEY, raw)) eventsSaveBlocked = true;
    return [];
  }
  if ((parsed.dropped > 0 || parsed.repaired > 0) && !backupRawStorage(STORAGE_KEY, raw)) {
    eventsSaveBlocked = true;
  }
  return parsed.items;
}

let saveTimer: number | null = null;
export function saveEventsDebounced(events: CalendarEvent[]): void {
  if (typeof window === 'undefined' || eventsSaveBlocked) return;
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch {
      // Ignore quota errors gracefully
    }
  }, 180);
}

/**
 * Lengkapi identitas acara sebelum disimpan dari editor/tambah cepat:
 * uid stabil dari id, source bawaan, updatedAt sekarang, freq recurrence
 * mengikuti `repeat` pilihan editor, dan id referensi tiap lampiran.
 * Field lain (termasuk yang tak dikenal editor) dipertahankan apa adanya.
 */
export function stampEventForSave(ev: CalendarEvent, now: Date = new Date()): CalendarEvent {
  const att = migrateAttachments(ev.attachments, ev.id);
  return {
    ...ev,
    uid: nonEmptyString(ev.uid) ? ev.uid : `${ev.id}@tanggalan.fsw`,
    source: nonEmptyString(ev.source) ? ev.source : 'local',
    updatedAt: now.toISOString(),
    recurrence: ev.recurrence ? { ...ev.recurrence, freq: ev.repeat } : undefined,
    attachments: att.attachments,
  };
}

function importKey(ev: CalendarEvent): string[] {
  return [ev.uid, ev.externalId].filter(nonEmptyString).map((k) => k.trim());
}

/**
 * Gabungkan hasil impor (.ics) tanpa duplikat: acara dengan uid/externalId
 * yang sama diperbarui di tempat (id lokal, kalender pilihan, tanda selesai,
 * dan status Sampah dipertahankan), bukan ditambah lagi. Impor berulang dari
 * berkas yang sama karena itu idempoten. Acara tanpa uid tidak bisa didedupe
 * dan selalu ditambahkan.
 */
export function mergeImportedEvents(
  existing: CalendarEvent[],
  incoming: CalendarEvent[],
  now: Date = new Date()
): CalendarEvent[] {
  const byKey = new Map<string, number>();
  existing.forEach((ev, idx) => {
    for (const key of importKey(ev)) if (!byKey.has(key)) byKey.set(key, idx);
  });
  const result = [...existing];
  // Dedupe di dalam berkas impor sendiri: kemunculan terakhir menang.
  const deduped = new Map<string, CalendarEvent>();
  const withoutKey: CalendarEvent[] = [];
  for (const ev of incoming) {
    const keys = importKey(ev);
    if (keys.length === 0) withoutKey.push(ev);
    else deduped.set(keys[0], ev);
  }
  for (const ev of [...deduped.values(), ...withoutKey]) {
    const matchIdx = importKey(ev)
      .map((key) => byKey.get(key))
      .find((idx) => idx !== undefined);
    if (matchIdx === undefined) {
      const added: CalendarEvent = {
        ...ev,
        updatedAt: ev.updatedAt ?? now.toISOString(),
      };
      for (const key of importKey(added)) byKey.set(key, result.length);
      result.push(added);
    } else {
      const prev = result[matchIdx];
      result[matchIdx] = {
        ...prev,
        ...ev,
        id: prev.id,
        category: prev.category,
        completedDates: prev.completedDates,
        deletedAt: prev.deletedAt,
        uid: ev.uid ?? prev.uid,
        externalId: ev.externalId ?? prev.externalId,
        source: ev.source ?? prev.source,
        updatedAt: ev.updatedAt ?? now.toISOString(),
      };
    }
  }
  return result;
}

/** Aturan pengulangan efektif: recurrence baru menang, `repeat` lama jadi cadangan. */
export function effectiveRecurrence(ev: CalendarEvent): RecurrenceRule {
  const rule = ev.recurrence ?? {};
  return {
    ...rule,
    freq: rule.freq && REPEAT_VALUES.includes(rule.freq) ? rule.freq : ev.repeat,
    interval:
      typeof rule.interval === 'number' && Number.isInteger(rule.interval) && rule.interval >= 1
        ? rule.interval
        : 1,
  };
}

function utcDateKey(utc: number): string {
  const d = new Date(utc);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

/**
 * Indeks kejadian ke-berapa (0-based) tanggal mulai kandidat, atau -1 bila
 * bukan kejadian. Bulan/tahun yang tidak punya tanggal itu (31 Jan -> Feb,
 * 29 Feb di tahun non-kabisat) tidak menghasilkan kejadian dan tidak
 * menghabiskan `count`.
 */
function occurrenceIndex(ev: CalendarEvent, startUtc: number): number {
  const start = parseDateKey(ev.date);
  const evStartUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  if (startUtc < evStartUtc) return -1;
  const rule = effectiveRecurrence(ev);
  const interval = rule.interval ?? 1;
  const diffDays = Math.round((startUtc - evStartUtc) / 86400000);
  const cand = new Date(startUtc);
  switch (rule.freq) {
    case 'none':
      return startUtc === evStartUtc ? 0 : -1;
    case 'daily':
    case 'weekly':
    case 'selapan': {
      const step = interval * (rule.freq === 'daily' ? 1 : rule.freq === 'weekly' ? 7 : 35);
      return diffDays % step === 0 ? diffDays / step : -1;
    }
    case 'monthly': {
      if (cand.getUTCDate() !== start.getDate()) return -1;
      const monthDiff =
        (cand.getUTCFullYear() - start.getFullYear()) * 12 +
        (cand.getUTCMonth() - start.getMonth());
      if (monthDiff < 0 || monthDiff % interval !== 0) return -1;
      let index = -1;
      for (let k = 0; k <= monthDiff; k += interval) {
        const y = start.getFullYear() + Math.floor((start.getMonth() + k) / 12);
        const m = (start.getMonth() + k) % 12;
        const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        if (start.getDate() <= daysInMonth) index++;
      }
      return index;
    }
    case 'yearly': {
      if (cand.getUTCDate() !== start.getDate() || cand.getUTCMonth() !== start.getMonth()) {
        return -1;
      }
      const yearDiff = cand.getUTCFullYear() - start.getFullYear();
      if (yearDiff < 0 || yearDiff % interval !== 0) return -1;
      let index = -1;
      for (let k = 0; k <= yearDiff; k += interval) {
        const probe = new Date(Date.UTC(start.getFullYear() + k, start.getMonth(), start.getDate()));
        if (probe.getUTCMonth() === start.getMonth()) index++;
      }
      return index;
    }
    default:
      return -1;
  }
}

/** Apakah dateKey adalah tanggal mulai satu kejadian acara (sesudah count/endDate/exceptions). */
export function isEventOccurrenceStart(ev: CalendarEvent, dateKey: string): boolean {
  if (!isValidDateKey(dateKey) || !isValidDateKey(ev.date)) return false;
  const cand = parseDateKey(dateKey);
  const startUtc = Date.UTC(cand.getFullYear(), cand.getMonth(), cand.getDate());
  const index = occurrenceIndex(ev, startUtc);
  if (index < 0) return false;
  const rule = effectiveRecurrence(ev);
  if (typeof rule.count === 'number' && index >= rule.count) return false;
  if (rule.endDate && dateKey > rule.endDate) return false;
  if (rule.exceptions?.includes(dateKey)) return false;
  return true;
}

/** Expands events including 35-day Selapan repeats for a given YYYY-MM-DD key. */
export function getEventsForDate(events: CalendarEvent[], dateKey: string): CalendarEvent[] {
  const target = parseDateKey(dateKey);
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());

  const isOccurrenceStart = (ev: CalendarEvent, startUtc: number): boolean =>
    isEventOccurrenceStart(ev, utcDateKey(startUtc));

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

/* ------------------------------------------------------------------ */
/* Detail poin 4: ubah/hapus satu kejadian vs seluruh seri             */
/* ------------------------------------------------------------------ */

/** Cakupan ubah/hapus acara berulang yang dipilih pengguna. */
export type EditScope = 'occurrence' | 'series';

export function isRecurringEvent(ev: CalendarEvent): boolean {
  const freq = effectiveRecurrence(ev).freq;
  return Boolean(freq && freq !== 'none');
}

export function shiftDateKey(dateKey: string, days: number): string {
  const d = parseDateKey(dateKey);
  const shifted = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + days));
  return utcDateKey(shifted.getTime());
}

function spanDaysOf(ev: CalendarEvent): number {
  if (!ev.endDate || ev.endDate <= ev.date) return 0;
  const start = parseDateKey(ev.date);
  const end = parseDateKey(ev.endDate);
  return Math.round(
    (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
      Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
      86400000
  );
}

/**
 * Tanggal mulai kejadian yang menutupi `dateKey` (untuk acara multi-hari,
 * ketukan di hari ke-2 tetap menunjuk kejadian yang sama), atau null bila
 * tanggal itu bukan bagian kejadian mana pun (mis. sudah dikecualikan).
 */
export function occurrenceStartForDate(ev: CalendarEvent, dateKey: string): string | null {
  if (!isValidDateKey(dateKey)) return null;
  for (let back = 0; back <= Math.min(spanDaysOf(ev), 366); back++) {
    const candidate = shiftDateKey(dateKey, -back);
    if (isEventOccurrenceStart(ev, candidate)) return candidate;
  }
  return null;
}

/** Label pengulangan untuk detail acara, mis. "Berulang setiap minggu". */
export function repeatLabel(ev: CalendarEvent): string | null {
  const rule = effectiveRecurrence(ev);
  const interval = rule.interval ?? 1;
  const base = (() => {
    switch (rule.freq) {
      case 'daily':
        return interval > 1 ? `Berulang setiap ${interval} hari` : 'Berulang setiap hari';
      case 'weekly':
        return interval > 1 ? `Berulang setiap ${interval} minggu` : 'Berulang setiap minggu';
      case 'monthly':
        return interval > 1 ? `Berulang setiap ${interval} bulan` : 'Berulang setiap bulan';
      case 'yearly':
        return interval > 1 ? `Berulang setiap ${interval} tahun` : 'Berulang setiap tahun';
      case 'selapan':
        return interval > 1
          ? `Berulang selapan (${35 * interval} hari)`
          : 'Berulang selapan (35 hari)';
      default:
        return null;
    }
  })();
  if (!base) return null;
  if (typeof rule.count === 'number') return `${base} · ${rule.count} kali`;
  if (rule.endDate) return `${base} · sampai ${rule.endDate}`;
  return base;
}

/**
 * Kecualikan satu kejadian dari seri (EXDATE dari fondasi data poin 3):
 * seri tetap utuh, kejadian pada `occurrenceDateKey` tidak tampil lagi.
 */
export function withOccurrenceException(
  ev: CalendarEvent,
  occurrenceDateKey: string,
  now: Date = new Date()
): CalendarEvent {
  const rule = effectiveRecurrence(ev);
  const exceptions = [...new Set([...(rule.exceptions ?? []), occurrenceDateKey])].sort();
  return {
    ...ev,
    recurrence: { ...rule, exceptions },
    updatedAt: now.toISOString(),
  };
}

export interface OccurrenceSplit {
  /** Seri asal dengan kejadian itu dikecualikan (EXDATE). */
  series: CalendarEvent;
  /** Acara lepas hasil edit satu kejadian: id/uid baru, tidak berulang. */
  detached: CalendarEvent;
  /** Isi berkas yang perlu disalin di IndexedDB: id lama seri -> id baru lepas. */
  attachmentCopies: { from: string; to: string }[];
}

/**
 * Pisahkan hasil edit "hanya kejadian ini" dari serinya. `edited` adalah
 * isi editor (id masih id seri, tanggal mulai di kejadian yang dipilih);
 * seri asal hanya ditambah EXDATE, semua kejadian lain tidak berubah.
 * Lampiran warisan seri mendapat id baru supaya isi berkasnya bisa disalin
 * dan penghapusan di satu acara tidak merusak acara lainnya; lampiran yang
 * baru ditambah di editor tetap memakai id-nya sendiri.
 */
export function splitOccurrenceEdit(
  series: CalendarEvent,
  edited: CalendarEvent,
  occurrenceDateKey: string,
  newId: string,
  now: Date = new Date()
): OccurrenceSplit {
  const seriesAttachmentIds = new Set(
    (series.attachments ?? []).map((att) => att.id).filter(nonEmptyString)
  );
  const attachmentCopies: { from: string; to: string }[] = [];
  const attachments = (edited.attachments ?? []).map((att) => {
    if (att.id && seriesAttachmentIds.has(att.id)) {
      const to = `${att.id}-occ-${stableHash(`${newId}|${att.id}`)}`;
      attachmentCopies.push({ from: att.id, to });
      return { ...att, id: to };
    }
    return att;
  });
  const detached: CalendarEvent = {
    ...edited,
    id: newId,
    uid: `${newId}@tanggalan.fsw`,
    source: 'local',
    externalId: undefined,
    repeat: 'none',
    recurrence: undefined,
    deletedAt: undefined,
    attachments: attachments.length > 0 ? attachments : undefined,
    completedDates: series.completedDates?.includes(occurrenceDateKey)
      ? [occurrenceDateKey]
      : undefined,
    updatedAt: now.toISOString(),
  };
  return {
    series: withOccurrenceException(series, occurrenceDateKey, now),
    detached,
    attachmentCopies,
  };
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

function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function icsUnescape(text: string): string {
  return text
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function icsStamp(iso: string): string {
  return `${iso.replace(/[-:]/g, '').split('.')[0]}Z`;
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
    // UID stabil: uid tersimpan menang; data lama memakai turunan id yang sama.
    const uid = nonEmptyString(ev.uid) ? ev.uid : `${ev.id}@tanggalan.fsw`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${icsStamp(new Date().toISOString())}`);
    if (isValidTimestamp(ev.updatedAt)) lines.push(`LAST-MODIFIED:${icsStamp(ev.updatedAt)}`);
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
      const ref = att.id ? `;X-TANGGALAN-ATTACHMENT-ID=${att.id.replace(/[,;:]/g, '-')}` : '';
      lines.push(`ATTACH;FILENAME=${att.name.replace(/[,;]/g, ' ')}${ref}:tanggalan-lampiran:${encodeURIComponent(att.name)}`);
    }
    if (ev.location) lines.push(`LOCATION:${icsEscape(ev.location)}`);
    const rule = effectiveRecurrence(ev);
    if (rule.freq && rule.freq !== 'none') {
      const freq =
        rule.freq === 'selapan' || rule.freq === 'daily'
          ? 'DAILY'
          : rule.freq.toUpperCase();
      const interval = (rule.interval ?? 1) * (rule.freq === 'selapan' ? 35 : 1);
      const parts = [`FREQ=${freq}`];
      if (interval > 1) parts.push(`INTERVAL=${interval}`);
      if (typeof rule.count === 'number') parts.push(`COUNT=${rule.count}`);
      if (rule.endDate) {
        const until = rule.endDate.replace(/-/g, '');
        parts.push(`UNTIL=${ev.time ? `${until}T${ev.time.replace(':', '')}00` : until}`);
      }
      lines.push(`RRULE:${parts.join(';')}`);
    }
    if (rule.exceptions && rule.exceptions.length > 0) {
      const values = rule.exceptions.map((key) => {
        const compact = key.replace(/-/g, '');
        return ev.time ? `${compact}T${ev.time.replace(':', '')}00` : compact;
      });
      lines.push(`EXDATE${ev.time ? '' : ';VALUE=DATE'}:${values.join(',')}`);
    }
    const emojiPrefix = ev.emoji && !ev.emoji.startsWith('icon:') ? `${ev.emoji} ` : '';
    const summaryText = `${emojiPrefix}${ev.title}`;
    lines.push(`SUMMARY:${icsEscape(summaryText)}`);
    if (ev.notes) lines.push(`DESCRIPTION:${icsEscape(ev.notes)}`);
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

/* ------------------------------------------------------------------ */
/* Undangan email .ics (METHOD:REQUEST) — pengguna yang menekan Kirim  */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export function isEmailAddress(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

/** Undangan yang benar-benar alamat email; nama saja tidak bisa diemail. */
export function inviteeEmails(ev: CalendarEvent): string[] {
  return [...new Set((ev.invitees ?? []).map((s) => s.trim()).filter(isEmailAddress))];
}

/* ------------------------------------------------------------------ */
/* Tautan rapat kustom, riwayat peserta & teks berbagi (TGL-008)       */
/* ------------------------------------------------------------------ */

export type MeetingProvider = 'meet' | 'zoom' | 'jitsi' | 'other';

/**
 * Validasi dan normalisasi URL rapat ke skema `https://` yang aman.
 * Menolak skema tidak aman (javascript:, data:, http:, dsb.).
 */
export function normalizeMeetingUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https:\/\//i.test(trimmed)) {
    return null;
  }
  const withScheme = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectMeetingProvider(url?: string): MeetingProvider | null {
  if (!url) return null;
  const lower = url.toLowerCase();
  if (lower.includes('meet.google.com')) return 'meet';
  if (lower.includes('zoom.us') || lower.includes('zoom.com')) return 'zoom';
  if (lower.includes('meet.jit.si')) return 'jitsi';
  return 'other';
}

export function meetingProviderLabel(provider: MeetingProvider | null): string {
  switch (provider) {
    case 'meet':
      return 'Google Meet';
    case 'zoom':
      return 'Zoom';
    case 'jitsi':
      return 'Jitsi';
    default:
      return 'Tautan Rapat';
  }
}

export function buildShareInviteText(ev: CalendarEvent, whenLabel?: string): string {
  const when =
    whenLabel ??
    `${ev.date}${ev.time ? ` · ${ev.time.replace(':', '.')}${ev.endTime ? `–${ev.endTime.replace(':', '.')}` : ''}` : ' · Seharian'}`;
  const lines = [
    `Undangan: ${ev.emoji && !ev.emoji.startsWith('icon:') ? `${ev.emoji} ` : ''}${ev.title}`,
    `Waktu: ${when}`,
  ];
  if (ev.location) lines.push(`Lokasi: ${ev.location}`);
  if (ev.conferenceUrl) {
    const label = meetingProviderLabel(detectMeetingProvider(ev.conferenceUrl));
    lines.push(`${label}: ${ev.conferenceUrl}`);
  }
  if (ev.notes) lines.push(`Catatan: ${ev.notes}`);
  lines.push('', 'Dibagikan dari Tanggalan.');
  return lines.join('\n');
}

const RECENT_INVITEES_KEY = 'tanggalan_recent_invitees_v1';
const MAX_RECENT_INVITEES = 12;

export function loadRecentInvitees(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_INVITEES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(nonEmptyString).slice(0, MAX_RECENT_INVITEES);
  } catch {
    return [];
  }
}

export function rememberInvitees(entries: string[]): void {
  if (typeof window === 'undefined' || entries.length === 0) return;
  try {
    const prev = loadRecentInvitees();
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const raw of [...entries, ...prev]) {
      const clean = raw.trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      merged.push(clean);
      if (merged.length >= MAX_RECENT_INVITEES) break;
    }
    window.localStorage.setItem(RECENT_INVITEES_KEY, JSON.stringify(merged));
  } catch {
    // Abaikan kuota penyimpanan lokal.
  }
}

export interface InviteIcsOptions {
  /** Bila diisi, undangan hanya untuk kejadian itu (RECURRENCE-ID), tanpa RRULE. */
  occurrenceDateKey?: string;
  now?: Date;
}

/**
 * Berkas undangan iCalendar (iTIP METHOD:REQUEST) untuk satu acara.
 * Tanggalan tidak punya akun/server email, jadi berkas ini diserahkan ke
 * aplikasi email pengguna (share sheet / lampiran manual) dan pengguna
 * sendiri yang menekan Kirim. ORGANIZER memakai alamat lokal Tanggalan
 * karena tidak ada akun pengirim; penerima tetap bisa menambahkannya ke
 * kalender mereka dari lampiran .ics.
 */
export function buildInviteIcs(ev: CalendarEvent, options: InviteIcsOptions = {}): string {
  const now = options.now ?? new Date();
  const occurrence = options.occurrenceDateKey;
  const startKey = occurrence ?? ev.date;
  const span = spanDaysOf(ev);
  const endKey = shiftDateKey(startKey, span);
  const uid = nonEmptyString(ev.uid) ? ev.uid : `${ev.id}@tanggalan.fsw`;
  // SEQUENCE naik mengikuti updatedAt supaya undangan ulang sesudah edit
  // dikenali klien email sebagai pembaruan, bukan duplikat.
  const sequence = isValidTimestamp(ev.updatedAt)
    ? Math.floor(new Date(ev.updatedAt).getTime() / 60000)
    : 0;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tanggalan//com.tanggalan.fsw//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${icsStamp(now.toISOString())}`,
    `SEQUENCE:${sequence}`,
    'STATUS:CONFIRMED',
    'ORGANIZER;CN=Pengguna Tanggalan:mailto:undangan@tanggalan.local',
  ];
  const dt = startKey.replace(/-/g, '');
  const endDt = endKey.replace(/-/g, '');
  if (ev.time) {
    lines.push(`DTSTART:${dt}T${ev.time.replace(':', '')}00`);
    if (ev.endTime || endDt !== dt) {
      lines.push(`DTEND:${endDt}T${(ev.endTime ?? ev.time).replace(':', '')}00`);
    }
    if (occurrence) lines.push(`RECURRENCE-ID:${dt}T${ev.time.replace(':', '')}00`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${dt}`);
    if (endDt !== dt) lines.push(`DTEND;VALUE=DATE:${endDt}`);
    if (occurrence) lines.push(`RECURRENCE-ID;VALUE=DATE:${dt}`);
  }
  if (!occurrence) {
    const rule = effectiveRecurrence(ev);
    if (rule.freq && rule.freq !== 'none') {
      const freq =
        rule.freq === 'selapan' || rule.freq === 'daily' ? 'DAILY' : rule.freq.toUpperCase();
      const interval = (rule.interval ?? 1) * (rule.freq === 'selapan' ? 35 : 1);
      const parts = [`FREQ=${freq}`];
      if (interval > 1) parts.push(`INTERVAL=${interval}`);
      if (typeof rule.count === 'number') parts.push(`COUNT=${rule.count}`);
      if (rule.endDate) {
        const until = rule.endDate.replace(/-/g, '');
        parts.push(`UNTIL=${ev.time ? `${until}T${ev.time.replace(':', '')}00` : until}`);
      }
      lines.push(`RRULE:${parts.join(';')}`);
    }
    if (rule.exceptions && rule.exceptions.length > 0) {
      const values = rule.exceptions.map((key) => {
        const compact = key.replace(/-/g, '');
        return ev.time ? `${compact}T${ev.time.replace(':', '')}00` : compact;
      });
      lines.push(`EXDATE${ev.time ? '' : ';VALUE=DATE'}:${values.join(',')}`);
    }
  }
  for (const email of inviteeEmails(ev)) {
    lines.push(
      `ATTENDEE;CN=${email.replace(/[,;]/g, ' ')};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${email}`
    );
  }
  const emojiPrefix = ev.emoji && !ev.emoji.startsWith('icon:') ? `${ev.emoji} ` : '';
  const summaryText = `${emojiPrefix}${ev.title}`;
  lines.push(`SUMMARY:${icsEscape(summaryText)}`);
  if (ev.location) lines.push(`LOCATION:${icsEscape(ev.location)}`);
  if (ev.conferenceUrl) lines.push(`URL:${ev.conferenceUrl}`);
  const description = [
    ev.notes ?? '',
    ev.conferenceUrl ? `Konferensi video: ${ev.conferenceUrl}` : '',
    'Undangan dibuat dengan Tanggalan. Lampiran .ics ini bisa ditambahkan ke kalender kamu.',
  ]
    .filter(Boolean)
    .join('\n');
  lines.push(`DESCRIPTION:${icsEscape(description)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

export function inviteFileName(ev: CalendarEvent): string {
  const slug = ev.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `undangan-${slug || 'acara'}.ics`;
}

/** Tautan mailto: tujuan + subjek + isi; lampiran .ics tetap manual (mailto tidak bisa melampirkan). */
export function inviteMailtoUrl(ev: CalendarEvent, occurrenceDateKey?: string): string {
  const when = occurrenceDateKey ?? ev.date;
  const subject = `Undangan: ${ev.title}`;
  const body = [
    `Halo, kamu diundang ke acara "${ev.title}" pada ${when}${ev.time ? ` pukul ${ev.time.replace(':', '.')}` : ''}.`,
    ev.location ? `Lokasi: ${ev.location}` : '',
    '',
    'Berkas undangan .ics sudah diunduh dari Tanggalan — lampirkan berkas itu ke email ini sebelum menekan Kirim, supaya acara bisa ditambahkan ke kalendermu.',
  ]
    .filter((line, idx, arr) => line !== '' || arr[idx - 1] !== '')
    .join('\n');
  return `mailto:${inviteeEmails(ev).join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export type InviteHandoff = 'shared' | 'downloaded-mailto' | 'cancelled' | 'no-email';

/**
 * Serahkan undangan ke aplikasi email pengguna. Jalur utama: share sheet
 * sistem dengan berkas .ics terlampir (pengguna memilih aplikasi email lalu
 * menekan Kirim sendiri). Bila share berkas tidak didukung: unduh .ics lalu
 * buka mailto: — pengguna melampirkan berkasnya manual. Tanggalan tidak
 * pernah mengirim email sendiri.
 */
export async function handOffInvite(
  ev: CalendarEvent,
  occurrenceDateKey?: string
): Promise<InviteHandoff> {
  if (inviteeEmails(ev).length === 0) return 'no-email';
  const ics = buildInviteIcs(ev, { occurrenceDateKey });
  const file = new File([ics], inviteFileName(ev), { type: 'text/calendar' });
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
  };
  if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: `Undangan: ${ev.title}`,
        text: `Undangan acara "${ev.title}" dari Tanggalan. Pilih aplikasi email, lalu tekan Kirim.`,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Jatuh ke jalur unduh + mailto di bawah.
    }
  }
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = inviteFileName(ev);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  window.location.href = inviteMailtoUrl(ev, occurrenceDateKey);
  return 'downloaded-mailto';
}

export function parseIcsEvents(icsText: string): CalendarEvent[] {
  // Buka lipatan baris iCalendar (baris lanjutan diawali spasi/tab).
  const unfolded = icsText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);
  const parsed: CalendarEvent[] = [];
  for (const block of blocks) {
    const endIdx = block.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const summaryMatch = body.match(/^SUMMARY[^:\r\n]*:([^\r\n]+)/im);
    const dtStartMatch = body.match(/^DTSTART[^:\r\n]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/im);
    if (!summaryMatch || !dtStartMatch) continue;
    const date = `${dtStartMatch[1]}-${dtStartMatch[2]}-${dtStartMatch[3]}`;
    if (!isValidDateKey(date)) continue;
    const descMatch = body.match(/^DESCRIPTION[^:\r\n]*:([^\r\n]+)/im);
    const locMatch = body.match(/^LOCATION[^:\r\n]*:([^\r\n]+)/im);
    const dtEndMatch = body.match(/^DTEND[^:\r\n]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/im);
    const urlMatch = body.match(/^URL[^:\r\n]*:(https?:\/\/[^\r\n]+)/im);
    const uidMatch = body.match(/^UID[^:\r\n]*:([^\r\n]+)/im);
    const uid = uidMatch ? uidMatch[1].trim() : undefined;
    const modifiedMatch = body.match(
      /^LAST-MODIFIED[^:\r\n]*:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?/im
    );
    const updatedAt = modifiedMatch
      ? `${modifiedMatch[1]}-${modifiedMatch[2]}-${modifiedMatch[3]}T${modifiedMatch[4]}:${modifiedMatch[5]}:${modifiedMatch[6]}.000Z`
      : undefined;
    const invitees = [...body.matchAll(/ATTENDEE[^:\r\n]*CN=([^;:\r\n]+)/gi)].map((m) => m[1].trim());
    const attachments: EventAttachment[] = [];
    for (const m of body.matchAll(/^ATTACH([^:\r\n]*):([^\r\n]+)/gim)) {
      const params = m[1];
      const filename = params.match(/FILENAME=([^;]+)/i)?.[1]?.trim();
      const refId = params.match(/X-TANGGALAN-ATTACHMENT-ID=([^;]+)/i)?.[1]?.trim();
      const value = m[2].trim();
      const name =
        filename ??
        (value.startsWith('tanggalan-lampiran:')
          ? decodeURIComponent(value.slice('tanggalan-lampiran:'.length))
          : value.split('/').pop());
      if (name) attachments.push({ id: refId || undefined, name });
    }
    const exceptions: string[] = [];
    for (const m of body.matchAll(/^EXDATE[^:\r\n]*:([^\r\n]+)/gim)) {
      for (const value of m[1].split(',')) {
        const dm = value.trim().match(/^(\d{4})(\d{2})(\d{2})/);
        if (dm) {
          const key = `${dm[1]}-${dm[2]}-${dm[3]}`;
          if (isValidDateKey(key)) exceptions.push(key);
        }
      }
    }
    let repeat: EventRepeat = 'none';
    let recurrence: RecurrenceRule | undefined;
    const rruleMatch = body.match(/^RRULE:([^\r\n]+)/im);
    if (rruleMatch) {
      const parts = new Map<string, string>();
      for (const part of rruleMatch[1].split(';')) {
        const eq = part.indexOf('=');
        if (eq > 0) parts.set(part.slice(0, eq).trim().toUpperCase(), part.slice(eq + 1).trim());
      }
      const freq = (parts.get('FREQ') ?? '').toUpperCase();
      const rawInterval = Number(parts.get('INTERVAL') ?? '1');
      const interval = Number.isInteger(rawInterval) && rawInterval >= 1 ? rawInterval : 1;
      let ruleInterval = interval;
      if (freq === 'DAILY' && interval % 35 === 0) {
        repeat = 'selapan';
        ruleInterval = interval / 35;
      } else if (freq === 'DAILY') repeat = 'daily';
      else if (freq === 'WEEKLY') repeat = 'weekly';
      else if (freq === 'MONTHLY') repeat = 'monthly';
      else if (freq === 'YEARLY') repeat = 'yearly';
      if (repeat !== 'none') {
        recurrence = { freq: repeat };
        if (ruleInterval > 1) recurrence.interval = ruleInterval;
        const count = Number(parts.get('COUNT'));
        if (Number.isInteger(count) && count >= 1) recurrence.count = count;
        const until = parts.get('UNTIL')?.match(/^(\d{4})(\d{2})(\d{2})/);
        if (until) {
          const endKey = `${until[1]}-${until[2]}-${until[3]}`;
          if (isValidDateKey(endKey) && endKey >= date) recurrence.endDate = endKey;
        }
      }
    }
    if (exceptions.length > 0) {
      recurrence = {
        ...(recurrence ?? { freq: repeat }),
        exceptions: [...new Set(exceptions)].sort(),
      };
    }
    // ID lokal stabil: ekspor Tanggalan sendiri memulihkan id aslinya;
    // UID luar diturunkan deterministik supaya impor ulang tidak menggandakan.
    const ownId = uid?.match(/^(.+)@tanggalan\.fsw$/)?.[1];
    const id = ownId ?? (uid ? `ics-${stableHash(uid)}` : `ics-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    const endDateKey = dtEndMatch
      ? `${dtEndMatch[1]}-${dtEndMatch[2]}-${dtEndMatch[3]}`
      : undefined;
    parsed.push({
      id,
      uid,
      source: 'ics',
      externalId: uid,
      updatedAt,
      title: icsUnescape(summaryMatch[1]).trim(),
      date,
      time: dtStartMatch[4] && dtStartMatch[5] ? `${dtStartMatch[4]}:${dtStartMatch[5]}` : undefined,
      endTime: dtEndMatch?.[4] && dtEndMatch?.[5] ? `${dtEndMatch[4]}:${dtEndMatch[5]}` : undefined,
      endDate: endDateKey && isValidDateKey(endDateKey) && endDateKey > date ? endDateKey : undefined,
      conferenceUrl: urlMatch ? urlMatch[1].trim() : undefined,
      invitees: invitees.length > 0 ? invitees : undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      location: locMatch ? icsUnescape(locMatch[1]).trim() : undefined,
      category: 'personal',
      repeat,
      recurrence,
      notes: descMatch ? icsUnescape(descMatch[1]).trim() : undefined,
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
    ...events.slice(0, 3).map((e) => `${e.emoji && !e.emoji.startsWith('icon:') ? e.emoji + ' ' : ''}${e.time ? e.time + ' · ' : ''}${e.title}`),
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
