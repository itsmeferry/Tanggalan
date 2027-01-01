// Sinkron kalender perangkat (poin 2): dua arah antara acara Tanggalan dan
// kalender Android (CalendarContract) lewat plugin native TanggalanCalendar.
//
// Dedupe memakai fondasi data PR #16: uid stabil + source + externalId.
// - Acara dari perangkat: source 'device-calendar',
//   externalId 'device:<calendarId>:<deviceEventId>', uid dari UID_2445
//   bila ada, selain itu diturunkan stabil dari externalId.
// - Acara lokal yang dikirim ke perangkat: uid lokal ditulis sebagai
//   UID_2445 (bila penyedia menerima), externalId diisi tautan perangkat,
//   jadi sinkron berikutnya mengenali acara yang sama, bukan menduplikat.
//
// Konflik: perubahan lokal sejak sinkron terakhir (updatedAt > lastSyncAt)
// menang dan dikirim; selain itu versi perangkat yang menang saat ditarik.
// Kalender hanya-baca tidak pernah ditulis. Acara di Sampah yang tertaut
// menghapus salinan perangkatnya (kalender bisa-ditulis saja); acara yang
// hilang diam-diam di perangkat TIDAK ikut menghapus acara lokal, karena
// tidak bisa dibedakan dari kalender yang tidak dipilih lagi.
//
// Yang tidak ikut sinkron: pengingat, undangan, lampiran, warna acara,
// tanda selesai, dan aturan berulang di luar pola Tanggalan (mis. BYDAY
// beberapa hari) — yang terakhir diimpor sebagai pola terdekat dan
// dihitung di statistik supaya jujur terlihat.
import type { CalendarEvent, EventRepeat, RecurrenceRule } from './events';
import { effectiveRecurrence } from './events';

export const DEVICE_SOURCE = 'device-calendar';
const SETTINGS_KEY = 'tanggalan_device_sync_v1';

export interface DeviceCalendar {
  id: string;
  name: string;
  accountName: string;
  accountType: string;
  /** Warna ARGB dari Android; 0 = tidak diketahui. */
  color: number;
  primary: boolean;
  visible: boolean;
  accessLevel: number;
  writable: boolean;
  syncEvents: boolean;
}

export interface DeviceEventRaw {
  deviceEventId: string;
  calendarId: string;
  title: string;
  description: string;
  location: string;
  beginMs: number;
  endMs: number;
  allDay: boolean;
  timezone: string;
  rrule: string;
  exdate: string;
  uid2445: string;
  deleted: boolean;
}

export interface DeviceEventInput {
  uid: string;
  calendarId: string;
  deviceEventId?: string;
  title: string;
  description: string;
  location: string;
  beginMs: number;
  endMs: number;
  allDay: boolean;
  timezone: string;
  rrule: string;
  exdate: string;
}

export interface DeviceSyncSettings {
  selectedCalendarIds: string[];
  targetCalendarId: string | null;
  mode: 'auto' | 'manual';
  lastSyncAt: string | null;
  lastSummary: string | null;
}

export const DEFAULT_DEVICE_SYNC_SETTINGS: DeviceSyncSettings = {
  selectedCalendarIds: [],
  targetCalendarId: null,
  mode: 'manual',
  lastSyncAt: null,
  lastSummary: null,
};

export interface DeviceSyncStats {
  pulledNew: number;
  pulledUpdated: number;
  pushedNew: number;
  pushedUpdated: number;
  deletedOnDevice: number;
  trashedFromDevice: number;
  conflictsLocalWins: number;
  skippedReadOnly: number;
  skippedNoTarget: number;
  unsupportedRecurrence: number;
  failed: number;
}

export function emptyStats(): DeviceSyncStats {
  return {
    pulledNew: 0,
    pulledUpdated: 0,
    pushedNew: 0,
    pushedUpdated: 0,
    deletedOnDevice: 0,
    trashedFromDevice: 0,
    conflictsLocalWins: 0,
    skippedReadOnly: 0,
    skippedNoTarget: 0,
    unsupportedRecurrence: 0,
    failed: 0,
  };
}

export function deviceExternalId(calendarId: string, deviceEventId: string): string {
  return `device:${calendarId}:${deviceEventId}`;
}

export function parseDeviceExternalId(
  externalId: string | undefined
): { calendarId: string; deviceEventId: string } | null {
  if (!externalId) return null;
  const m = /^device:([^:]+):([^:]+)$/.exec(externalId.trim());
  return m ? { calendarId: m[1], deviceEventId: m[2] } : null;
}

/* ------------------------- konversi tanggal ------------------------- */

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function utcDateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function parseDateKeyParts(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y, m - 1, d];
}

function addDaysKey(key: string, days: number): string {
  const [y, m, d] = parseDateKeyParts(key);
  return utcDateKey(Date.UTC(y, m, d + days));
}

/** EXDATE perangkat (daftar datetime UTC/lokal) -> tanggal kejadian YYYY-MM-DD. */
export function parseExdateKeys(exdate: string, allDay: boolean): string[] {
  if (!exdate) return [];
  const keys: string[] = [];
  for (const part of exdate.split(',')) {
    const m = /(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(part.trim());
    if (!m) continue;
    if (m[7] === 'Z' && !allDay && m[4]) {
      // Datetime UTC acara berjam: tanggal lokalnya yang jadi kunci kejadian.
      const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
      keys.push(localDateKey(new Date(ms)));
    } else {
      keys.push(`${m[1]}-${m[2]}-${m[3]}`);
    }
  }
  return [...new Set(keys)].sort();
}

function exdateString(ev: CalendarEvent): string {
  const exceptions = effectiveRecurrence(ev).exceptions ?? [];
  if (exceptions.length === 0) return '';
  return exceptions
    .map((key) => {
      const [y, m, d] = parseDateKeyParts(key);
      if (!ev.time) {
        return `${y}${pad2(m + 1)}${pad2(d)}T000000Z`;
      }
      const [hh, mm] = ev.time.split(':').map(Number);
      const ms = new Date(y, m, d, hh || 0, mm || 0).getTime();
      const u = new Date(ms);
      return (
        `${u.getUTCFullYear()}${pad2(u.getUTCMonth() + 1)}${pad2(u.getUTCDate())}` +
        `T${pad2(u.getUTCHours())}${pad2(u.getUTCMinutes())}${pad2(u.getUTCSeconds())}Z`
      );
    })
    .join(',');
}

/* --------------------------- RRULE <-> pola --------------------------- */

const FREQ_TO_REPEAT: Record<string, EventRepeat> = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
};

export interface ParsedRrule {
  repeat: EventRepeat;
  recurrence?: RecurrenceRule;
  /** true bila RRULE punya bagian di luar pola Tanggalan (diimpor terdekat). */
  unsupported: boolean;
}

export function parseDeviceRrule(rrule: string): ParsedRrule {
  if (!rrule) return { repeat: 'none', unsupported: false };
  const parts = new Map<string, string>();
  for (const chunk of rrule.split(';')) {
    const eq = chunk.indexOf('=');
    if (eq > 0) parts.set(chunk.slice(0, eq).trim().toUpperCase(), chunk.slice(eq + 1).trim());
  }
  const freq = (parts.get('FREQ') ?? '').toUpperCase();
  const intervalRaw = Number(parts.get('INTERVAL') ?? '1');
  const interval = Number.isInteger(intervalRaw) && intervalRaw >= 1 ? intervalRaw : 1;
  let unsupported = false;
  // Bagian yang tidak bisa diwakili pola Tanggalan.
  for (const key of ['BYDAY', 'BYMONTHDAY', 'BYSETPOS', 'BYMONTH', 'BYWEEKNO', 'BYYEARDAY']) {
    if (parts.has(key)) unsupported = true;
  }
  let repeat: EventRepeat = FREQ_TO_REPEAT[freq] ?? 'none';
  if (!FREQ_TO_REPEAT[freq]) unsupported = true;
  // Selapan Tanggalan dikirim sebagai DAILY;INTERVAL=35 — kenali kembali.
  let effectiveInterval = interval;
  if (freq === 'DAILY' && interval % 35 === 0) {
    repeat = 'selapan';
    effectiveInterval = interval / 35;
  }
  const recurrence: RecurrenceRule = { freq: repeat, interval: effectiveInterval };
  const countRaw = Number(parts.get('COUNT') ?? '');
  if (Number.isInteger(countRaw) && countRaw >= 1) recurrence.count = countRaw;
  const until = parts.get('UNTIL');
  if (until) {
    const m = /(\d{4})(\d{2})(\d{2})/.exec(until);
    if (m) recurrence.endDate = `${m[1]}-${m[2]}-${m[3]}`;
    else unsupported = true;
  }
  return {
    repeat,
    recurrence: repeat === 'none' ? undefined : recurrence,
    unsupported,
  };
}

export function buildDeviceRrule(ev: CalendarEvent): string {
  const rule = effectiveRecurrence(ev);
  const freq = rule.freq ?? ev.repeat;
  if (!freq || freq === 'none') return '';
  const interval = rule.interval ?? 1;
  const chunks: string[] = [];
  if (freq === 'selapan') {
    chunks.push('FREQ=DAILY', `INTERVAL=${35 * interval}`);
  } else {
    chunks.push(`FREQ=${freq.toUpperCase()}`);
    if (interval > 1) chunks.push(`INTERVAL=${interval}`);
  }
  if (rule.count && rule.count >= 1) chunks.push(`COUNT=${rule.count}`);
  if (rule.endDate) {
    const [y, m, d] = parseDateKeyParts(rule.endDate);
    // UNTIL inklusif sampai akhir hari tanggal terakhir (UTC).
    chunks.push(`UNTIL=${y}${pad2(m + 1)}${pad2(d)}T235959Z`);
  }
  return chunks.join(';');
}

/* --------------------- perangkat -> acara Tanggalan --------------------- */

export function deviceEventToLocal(
  raw: DeviceEventRaw,
  fallbackCategory: string
): { event: CalendarEvent; unsupportedRecurrence: boolean } {
  const externalId = deviceExternalId(raw.calendarId, raw.deviceEventId);
  const uid = raw.uid2445.trim() || `${externalId}@device.tanggalan.fsw`;
  const parsed = parseDeviceRrule(raw.rrule);
  const exceptions = parseExdateKeys(raw.exdate, raw.allDay);
  const recurrence = parsed.recurrence
    ? { ...parsed.recurrence, ...(exceptions.length ? { exceptions } : {}) }
    : undefined;

  let date: string;
  let time: string | undefined;
  let endDate: string | undefined;
  let endTime: string | undefined;
  if (raw.allDay) {
    // Acara seharian Android: DTSTART tengah malam UTC, DTEND eksklusif.
    date = utcDateKey(raw.beginMs);
    if (raw.endMs > raw.beginMs) {
      const lastDay = addDaysKey(utcDateKey(raw.endMs), -1);
      if (lastDay > date) endDate = lastDay;
    }
  } else {
    const begin = new Date(raw.beginMs);
    date = localDateKey(begin);
    time = `${pad2(begin.getHours())}:${pad2(begin.getMinutes())}`;
    if (raw.endMs > raw.beginMs) {
      const end = new Date(raw.endMs);
      const endKey = localDateKey(end);
      endTime = `${pad2(end.getHours())}:${pad2(end.getMinutes())}`;
      if (endKey > date) endDate = endKey;
      // Berakhir tepat tengah malam hari berikutnya = selesai akhir hari mulai.
      if (endKey === addDaysKey(date, 1) && endTime === '00:00') {
        endDate = undefined;
        endTime = undefined;
      }
    }
  }

  return {
    unsupportedRecurrence: parsed.unsupported,
    event: {
      id: `device-${raw.calendarId}-${raw.deviceEventId}`,
      title: raw.title.trim() || '(Tanpa judul)',
      date,
      time,
      endTime,
      endDate,
      category: fallbackCategory,
      repeat: parsed.repeat,
      recurrence,
      location: raw.location.trim() || undefined,
      notes: raw.description.trim() || undefined,
      uid,
      source: DEVICE_SOURCE,
      externalId,
    },
  };
}

/* --------------------- acara Tanggalan -> perangkat --------------------- */

export function localEventToDeviceInput(
  ev: CalendarEvent,
  calendarId: string,
  deviceEventId?: string
): DeviceEventInput {
  const [y, m, d] = parseDateKeyParts(ev.date);
  const allDay = !ev.time;
  let beginMs: number;
  let endMs: number;
  if (allDay) {
    beginMs = Date.UTC(y, m, d);
    const lastKey = ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;
    const [ey, em, ed] = parseDateKeyParts(lastKey);
    endMs = Date.UTC(ey, em, ed + 1); // eksklusif
  } else {
    const [hh, mm] = (ev.time ?? '08:00').split(':').map(Number);
    beginMs = new Date(y, m, d, hh || 0, mm || 0).getTime();
    const endKey = ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
    const [ey, em, ed] = parseDateKeyParts(endKey);
    if (ev.endTime) {
      const [eh, emin] = ev.endTime.split(':').map(Number);
      endMs = new Date(ey, em, ed, eh || 0, emin || 0).getTime();
    } else {
      endMs = beginMs + 3600000;
    }
    if (endMs <= beginMs) endMs = beginMs + 3600000;
  }
  return {
    uid: ev.uid?.trim() || `${ev.id}@tanggalan.fsw`,
    calendarId,
    deviceEventId,
    title: ev.title,
    description: ev.notes ?? '',
    location: ev.location ?? '',
    beginMs,
    endMs,
    allDay,
    timezone: allDay ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    rrule: buildDeviceRrule(ev),
    exdate: exdateString(ev),
  };
}

/** Apakah isi tersinkron dua acara sama (abaikan field khusus Tanggalan). */
function sameSyncedContent(a: CalendarEvent, b: CalendarEvent): boolean {
  const norm = (ev: CalendarEvent) =>
    JSON.stringify({
      title: ev.title,
      date: ev.date,
      time: ev.time ?? null,
      endTime: ev.endTime ?? null,
      endDate: ev.endDate ?? null,
      repeat: ev.repeat,
      recurrence: ev.recurrence
        ? {
            interval: ev.recurrence.interval ?? 1,
            endDate: ev.recurrence.endDate ?? null,
            count: ev.recurrence.count ?? null,
            exceptions: [...(ev.recurrence.exceptions ?? [])].sort(),
          }
        : null,
      location: ev.location ?? null,
      notes: ev.notes ?? null,
    });
  return norm(a) === norm(b);
}

/* ------------------------------ rencana ------------------------------ */

export interface DeviceSyncPlan {
  /** Acara lokal sesudah tarik (sebelum hasil kirim diterapkan). */
  events: CalendarEvent[];
  toPush: DeviceEventInput[];
  toDelete: Array<{ calendarId: string; deviceEventId: string }>;
  stats: DeviceSyncStats;
}

export interface DeviceSyncPlanOptions {
  calendars: DeviceCalendar[];
  selectedCalendarIds: string[];
  targetCalendarId: string | null;
  fallbackCategory: string;
  lastSyncAt: string | null;
  now?: Date;
}

/**
 * Rencana sinkron murni (tanpa plugin) supaya bisa diuji: tarik dulu dengan
 * dedupe uid/externalId, lalu tentukan kirim/hapus. Idempoten: menjalankan
 * rencana yang sama atas hasil sinkron yang sudah cocok tidak menghasilkan
 * kiriman baru.
 */
export function planDeviceSync(
  localEvents: CalendarEvent[],
  deviceEvents: DeviceEventRaw[],
  options: DeviceSyncPlanOptions
): DeviceSyncPlan {
  const now = options.now ?? new Date();
  const stats = emptyStats();
  const selected = new Set(options.selectedCalendarIds);
  const calendarById = new Map(options.calendars.map((c) => [c.id, c]));
  const lastSyncMs = options.lastSyncAt ? Date.parse(options.lastSyncAt) : NaN;

  const result = [...localEvents];
  const indexByKey = new Map<string, number>();
  const registerKeys = (ev: CalendarEvent, idx: number) => {
    for (const key of [ev.uid, ev.externalId]) {
      const k = key?.trim();
      if (k && !indexByKey.has(k)) indexByKey.set(k, idx);
    }
  };
  result.forEach(registerKeys);

  const deviceByExternalId = new Map<string, DeviceEventRaw>();
  for (const raw of deviceEvents) {
    if (selected.has(raw.calendarId)) {
      deviceByExternalId.set(deviceExternalId(raw.calendarId, raw.deviceEventId), raw);
    }
  }

  const locallyEditedSinceSync = (ev: CalendarEvent): boolean => {
    if (!ev.updatedAt || Number.isNaN(lastSyncMs)) return false;
    return Date.parse(ev.updatedAt) > lastSyncMs;
  };

  // 1) Tarik dari perangkat.
  for (const raw of deviceEvents) {
    if (!selected.has(raw.calendarId)) continue;
    const externalId = deviceExternalId(raw.calendarId, raw.deviceEventId);
    const uidKey = raw.uid2445.trim();
    const matchIdx =
      indexByKey.get(externalId) ?? (uidKey ? indexByKey.get(uidKey) : undefined);

    if (raw.deleted) {
      if (matchIdx !== undefined && !result[matchIdx].deletedAt) {
        result[matchIdx] = { ...result[matchIdx], deletedAt: now.toISOString() };
        stats.trashedFromDevice++;
      }
      continue;
    }

    const { event: incoming, unsupportedRecurrence } = deviceEventToLocal(
      raw,
      options.fallbackCategory
    );
    if (unsupportedRecurrence) stats.unsupportedRecurrence++;

    if (matchIdx === undefined) {
      const added: CalendarEvent = { ...incoming, updatedAt: now.toISOString() };
      registerKeys(added, result.length);
      result.push(added);
      stats.pulledNew++;
      continue;
    }

    const prev = result[matchIdx];
    if (prev.deletedAt) {
      // Di Sampah Tanggalan: jangan hidupkan lagi; penghapusan perangkat
      // ditangani langkah 3.
      continue;
    }
    if (sameSyncedContent(prev, incoming)) {
      // Sudah cocok; lengkapi tautan saja bila belum ada.
      if (prev.externalId !== externalId || !prev.uid) {
        result[matchIdx] = {
          ...prev,
          uid: prev.uid ?? incoming.uid,
          externalId,
        };
      }
      continue;
    }
    if (locallyEditedSinceSync(prev)) {
      // Konflik: lokal berubah sejak sinkron terakhir, lokal menang dan
      // akan dikirim di langkah 2.
      stats.conflictsLocalWins++;
      if (prev.externalId !== externalId) {
        result[matchIdx] = { ...prev, externalId };
      }
      continue;
    }
    result[matchIdx] = {
      ...prev,
      title: incoming.title,
      date: incoming.date,
      time: incoming.time,
      endTime: incoming.endTime,
      endDate: incoming.endDate,
      repeat: incoming.repeat,
      recurrence: incoming.recurrence,
      location: incoming.location,
      notes: incoming.notes,
      uid: prev.uid ?? incoming.uid,
      externalId,
      source: prev.source ?? DEVICE_SOURCE,
      updatedAt: now.toISOString(),
    };
    stats.pulledUpdated++;
  }

  // 2) Kirim acara aktif lokal.
  const toPush: DeviceEventInput[] = [];
  const target = options.targetCalendarId
    ? calendarById.get(options.targetCalendarId)
    : undefined;
  for (const ev of result) {
    if (ev.deletedAt) continue;
    const link = parseDeviceExternalId(ev.externalId);
    if (link && selected.has(link.calendarId)) {
      const raw = deviceByExternalId.get(ev.externalId ?? '');
      if (raw && !raw.deleted) {
        const { event: deviceVersion } = deviceEventToLocal(raw, ev.category);
        if (sameSyncedContent(ev, deviceVersion)) continue; // sudah cocok
        const cal = calendarById.get(link.calendarId);
        if (!cal?.writable) {
          stats.skippedReadOnly++;
          continue;
        }
        toPush.push(localEventToDeviceInput(ev, link.calendarId, link.deviceEventId));
        stats.pushedUpdated++;
        continue;
      }
      // Tertaut tapi tidak ada lagi di perangkat (dihapus di sana / di luar
      // batas baca): buat ulang di kalender tautannya bila bisa ditulis.
      const cal = calendarById.get(link.calendarId);
      if (cal?.writable) {
        toPush.push(localEventToDeviceInput(ev, link.calendarId));
        stats.pushedNew++;
      } else {
        stats.skippedReadOnly++;
      }
      continue;
    }
    if (link && !selected.has(link.calendarId)) {
      // Tertaut ke kalender yang sedang tidak dipilih: jangan sentuh,
      // jangan duplikat ke target.
      continue;
    }
    // Belum tertaut: kirim ke kalender target.
    if (!target) {
      stats.skippedNoTarget++;
      continue;
    }
    if (!target.writable) {
      stats.skippedReadOnly++;
      continue;
    }
    toPush.push(localEventToDeviceInput(ev, target.id));
    stats.pushedNew++;
  }

  // 3) Sampah tertaut menghapus salinan perangkat (bisa-ditulis saja).
  const toDelete: DeviceSyncPlan['toDelete'] = [];
  for (const ev of result) {
    if (!ev.deletedAt) continue;
    const link = parseDeviceExternalId(ev.externalId);
    if (!link || !selected.has(link.calendarId)) continue;
    const raw = deviceByExternalId.get(ev.externalId ?? '');
    if (!raw || raw.deleted) continue;
    if (!calendarById.get(link.calendarId)?.writable) {
      stats.skippedReadOnly++;
      continue;
    }
    toDelete.push({ calendarId: link.calendarId, deviceEventId: link.deviceEventId });
  }

  return { events: result, toPush, toDelete, stats };
}

export interface PushResult {
  uid: string;
  calendarId: string;
  deviceEventId?: string;
  ok: boolean;
  error?: string;
  code?: string;
}

/** Terapkan hasil kirim: isi externalId tautan perangkat, hitung gagal. */
export function applyPushResults(
  events: CalendarEvent[],
  results: PushResult[],
  stats: DeviceSyncStats,
  now: Date = new Date()
): CalendarEvent[] {
  const okByUid = new Map<string, PushResult>();
  for (const r of results) {
    if (r.ok && r.deviceEventId) okByUid.set(r.uid, r);
    else stats.failed++;
  }
  if (okByUid.size === 0) return events;
  return events.map((ev) => {
    const uid = ev.uid?.trim() || `${ev.id}@tanggalan.fsw`;
    const hit = okByUid.get(uid);
    if (!hit || !hit.deviceEventId) return ev;
    return {
      ...ev,
      uid,
      source: ev.source ?? 'local',
      externalId: deviceExternalId(hit.calendarId, hit.deviceEventId),
      updatedAt: now.toISOString(),
    };
  });
}

export function summarizeSync(stats: DeviceSyncStats): string {
  const parts: string[] = [];
  if (stats.pulledNew) parts.push(`${stats.pulledNew} acara baru ditarik`);
  if (stats.pulledUpdated) parts.push(`${stats.pulledUpdated} diperbarui dari perangkat`);
  if (stats.pushedNew) parts.push(`${stats.pushedNew} acara baru dikirim`);
  if (stats.pushedUpdated) parts.push(`${stats.pushedUpdated} perubahan dikirim`);
  if (stats.deletedOnDevice) parts.push(`${stats.deletedOnDevice} dihapus di perangkat`);
  if (stats.trashedFromDevice) parts.push(`${stats.trashedFromDevice} masuk Sampah dari perangkat`);
  if (stats.conflictsLocalWins) parts.push(`${stats.conflictsLocalWins} konflik dimenangkan versi Tanggalan`);
  if (stats.skippedReadOnly) parts.push(`${stats.skippedReadOnly} dilewati (kalender hanya-baca)`);
  if (stats.skippedNoTarget) parts.push(`${stats.skippedNoTarget} belum dikirim (kalender tujuan belum dipilih)`);
  if (stats.unsupportedRecurrence) parts.push(`${stats.unsupportedRecurrence} pola berulang diimpor sebagai pola terdekat`);
  if (stats.failed) parts.push(`${stats.failed} gagal ditulis`);
  return parts.length ? parts.join(' · ') : 'Sudah cocok, tidak ada perubahan.';
}

/* --------------------------- setelan tersimpan --------------------------- */

export function loadDeviceSyncSettings(): DeviceSyncSettings {
  if (typeof window === 'undefined') return DEFAULT_DEVICE_SYNC_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_DEVICE_SYNC_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DeviceSyncSettings>;
    return {
      selectedCalendarIds: Array.isArray(parsed.selectedCalendarIds)
        ? parsed.selectedCalendarIds.filter((v): v is string => typeof v === 'string')
        : [],
      targetCalendarId:
        typeof parsed.targetCalendarId === 'string' ? parsed.targetCalendarId : null,
      mode: parsed.mode === 'auto' ? 'auto' : 'manual',
      lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      lastSummary: typeof parsed.lastSummary === 'string' ? parsed.lastSummary : null,
    };
  } catch {
    return DEFAULT_DEVICE_SYNC_SETTINGS;
  }
}

export function saveDeviceSyncSettings(settings: DeviceSyncSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Kuota penuh: sinkron tetap jalan, setelan saja yang tidak tersimpan.
  }
}

/* ------------------------------ bridge native ------------------------------ */

export type DeviceSyncPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';

interface NativeCalendarPlugin {
  checkPermissions(): Promise<{ calendar?: string }>;
  requestPermissions(options?: { permissions: string[] }): Promise<{ calendar?: string }>;
  listCalendars(): Promise<{ calendars: DeviceCalendar[] }>;
  listEvents(options: { calendarIds: string[] }): Promise<{ events: DeviceEventRaw[] }>;
  upsertEvents(options: { events: DeviceEventInput[] }): Promise<{ results: PushResult[] }>;
  deleteEvents(options: {
    events: Array<{ calendarId: string; deviceEventId: string }>;
  }): Promise<{ deleted: number; failed: number }>;
  openAppSettings(): Promise<void>;
}

export function getNativeCalendarPlugin(): NativeCalendarPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } })
    .Capacitor;
  const plugin = cap?.Plugins?.TanggalanCalendar as NativeCalendarPlugin | undefined;
  return plugin ?? null;
}

function permissionFromState(state: string | undefined): DeviceSyncPermission {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt';
}

export async function checkDeviceSyncPermission(): Promise<DeviceSyncPermission> {
  const plugin = getNativeCalendarPlugin();
  if (!plugin) return 'unavailable';
  try {
    const result = await plugin.checkPermissions();
    return permissionFromState(result.calendar);
  } catch {
    return 'unavailable';
  }
}

export async function requestDeviceSyncPermission(): Promise<DeviceSyncPermission> {
  const plugin = getNativeCalendarPlugin();
  if (!plugin) return 'unavailable';
  try {
    const result = await plugin.requestPermissions({ permissions: ['calendar'] });
    return permissionFromState(result.calendar);
  } catch {
    return 'denied';
  }
}

export async function openDeviceSyncAppSettings(): Promise<void> {
  const plugin = getNativeCalendarPlugin();
  if (!plugin) return;
  try {
    await plugin.openAppSettings();
  } catch {
    // Pengaturan tidak terbuka: status di layar tetap menjelaskan langkahnya.
  }
}

export async function listDeviceCalendars(): Promise<DeviceCalendar[]> {
  const plugin = getNativeCalendarPlugin();
  if (!plugin) return [];
  const result = await plugin.listCalendars();
  return result.calendars ?? [];
}

export interface DeviceSyncRunResult {
  events: CalendarEvent[];
  stats: DeviceSyncStats;
  summary: string;
  syncedAt: string;
}

/**
 * Satu putaran sinkron penuh. Melempar error berkode PERMISSION_DENIED bila
 * izin belum ada, supaya UI menampilkan status jujur, bukan sukses palsu.
 */
export async function runDeviceSync(
  localEvents: CalendarEvent[],
  settings: DeviceSyncSettings,
  fallbackCategory: string,
  onPhase?: (phase: 'pull' | 'push' | 'delete') => void
): Promise<DeviceSyncRunResult> {
  const plugin = getNativeCalendarPlugin();
  if (!plugin) {
    const err = new Error(
      'Sinkron kalender perangkat hanya tersedia di aplikasi Android Tanggalan.'
    ) as Error & { code?: string };
    err.code = 'UNAVAILABLE';
    throw err;
  }
  const permission = await checkDeviceSyncPermission();
  if (permission !== 'granted') {
    const err = new Error(
      'Izin kalender belum diberikan, sinkron tidak dijalankan.'
    ) as Error & { code?: string };
    err.code = 'PERMISSION_DENIED';
    throw err;
  }
  const now = new Date();
  const calendars = await listDeviceCalendars();
  onPhase?.('pull');
  const { events: deviceEvents } = await plugin.listEvents({
    calendarIds: settings.selectedCalendarIds,
  });
  const plan = planDeviceSync(localEvents, deviceEvents ?? [], {
    calendars,
    selectedCalendarIds: settings.selectedCalendarIds,
    targetCalendarId: settings.targetCalendarId,
    fallbackCategory,
    lastSyncAt: settings.lastSyncAt,
    now,
  });
  let events = plan.events;
  if (plan.toPush.length > 0) {
    onPhase?.('push');
    const { results } = await plugin.upsertEvents({ events: plan.toPush });
    events = applyPushResults(events, results ?? [], plan.stats, now);
  }
  if (plan.toDelete.length > 0) {
    onPhase?.('delete');
    const deleted = await plugin.deleteEvents({ events: plan.toDelete });
    plan.stats.deletedOnDevice += deleted.deleted;
    plan.stats.failed += deleted.failed;
  }
  return {
    events,
    stats: plan.stats,
    summary: summarizeSync(plan.stats),
    syncedAt: now.toISOString(),
  };
}
