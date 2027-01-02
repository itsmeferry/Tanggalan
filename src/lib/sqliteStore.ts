import { Capacitor } from '@capacitor/core';
import {
  migrateStoredCalendars,
  migrateStoredEvents,
  type CalendarEvent,
  type LocalCalendar,
} from './events';

/**
 * Penyimpanan SQLite (native Android/iOS) untuk acara + multi-kalender.
 *
 * Prinsip aman:
 * - Web/PWA tetap localStorage (plugin web jeep-sqlite sengaja tidak dipasang).
 * - Migrasi localStorage -> SQLite hanya sekali: backup mentah ditulis dulu,
 *   isi ditulis dalam satu transaksi, dibaca balik dan diverifikasi
 *   (jumlah + checksum payload). Gagal di titik mana pun = transaksi
 *   di-rollback, aplikasi tetap memakai localStorage, dan kegagalan dicatat
 *   supaya tidak dicoba berulang pada versi aplikasi yang sama.
 * - Setelah migrasi berhasil SQLite jadi sumber utama di native, tetapi
 *   localStorage tetap ditulis sebagai cermin (mirror) untuk rollback:
 *   bila SQLite suatu saat tidak bisa dibuka/terbaca, data cermin dipakai
 *   dan statusnya dilaporkan jujur, bukan diam-diam kosong.
 * - Payload JSON tiap baris mempertahankan field tak dikenal apa adanya;
 *   kolom terindeks (calendar_id, date, uid, deleted_at) untuk kueri
 *   multi-kalender tanpa mem-parse semua payload.
 */

export interface StoreSnapshot {
  events: CalendarEvent[];
  calendars: LocalCalendar[];
  defaultCalendarId: string;
}

export type StorageMode = 'sqlite' | 'localstorage' | 'checking';

export interface StorageStatus {
  mode: StorageMode;
  /** true bila data native sudah termigrasi ke SQLite. */
  migrated: boolean;
  eventCount: number;
  calendarCount: number;
  /** Pesan jujur untuk Pengaturan; kosong bila tidak ada masalah. */
  message: string;
  lastSavedAt: string | null;
}

export const SQLITE_DB_NAME = 'tanggalan';
export const SQLITE_SCHEMA_VERSION = 1;

const EVENTS_KEY = 'tanggalan_events_v1';
const CALENDARS_KEY = 'tanggalan_calendars_v1';
const STATE_KEY = 'tanggalan_sqlite_state_v1';
const BACKUP_MANIFEST_KEY = 'tanggalan_pre_sqlite_backup_v1';

export const SQLITE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS calendars (
     id TEXT PRIMARY KEY,
     uid TEXT,
     label TEXT NOT NULL,
     color TEXT NOT NULL,
     source TEXT,
     external_id TEXT,
     updated_at TEXT,
     sort_order INTEGER NOT NULL DEFAULT 0,
     payload TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS events (
     id TEXT PRIMARY KEY,
     uid TEXT,
     calendar_id TEXT NOT NULL REFERENCES calendars(id),
     title TEXT NOT NULL,
     date TEXT NOT NULL,
     end_date TEXT,
     deleted_at TEXT,
     updated_at TEXT,
     source TEXT,
     external_id TEXT,
     sort_order INTEGER NOT NULL DEFAULT 0,
     payload TEXT NOT NULL
   )`,
  'CREATE INDEX IF NOT EXISTS idx_events_calendar_date ON events (calendar_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_events_date ON events (date)',
  'CREATE INDEX IF NOT EXISTS idx_events_uid ON events (uid)',
  'CREATE INDEX IF NOT EXISTS idx_events_deleted ON events (deleted_at)',
  `CREATE TABLE IF NOT EXISTS meta (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   )`,
];

/** Kalender pemulihan untuk acara yang kategorinya tidak ada di daftar. */
export function ensureCalendarsForEvents(snapshot: StoreSnapshot): StoreSnapshot {
  const known = new Set(snapshot.calendars.map((c) => c.id));
  const calendars = [...snapshot.calendars];
  for (const ev of snapshot.events) {
    if (ev.category && !known.has(ev.category)) {
      known.add(ev.category);
      calendars.push({
        id: ev.category,
        label: ev.category,
        color: '#4F6DF5',
        uid: `cal-${ev.category}@tanggalan.fsw`,
        source: 'local',
      });
    }
  }
  const defaultCalendarId = calendars.some((c) => c.id === snapshot.defaultCalendarId)
    ? snapshot.defaultCalendarId
    : (calendars[0]?.id ?? 'personal');
  return { events: snapshot.events, calendars, defaultCalendarId };
}

/** Checksum deterministik payload (FNV-1a) untuk verifikasi baca-balik. */
export function snapshotChecksum(snapshot: StoreSnapshot): string {
  const canonical = JSON.stringify({
    e: snapshot.events.map((ev) => JSON.stringify(ev)),
    c: snapshot.calendars.map((cal) => JSON.stringify(cal)),
    d: snapshot.defaultCalendarId,
  });
  let h = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${snapshot.events.length}:${snapshot.calendars.length}:${(h >>> 0).toString(36)}`;
}

/**
 * Normalisasi snapshot lewat migrasi fondasi data yang sama dengan
 * localStorage, supaya payload SQLite dan hasil baca-balik identik
 * (uid/source kalender & acara dilengkapi sekali, field asing utuh).
 */
export function normalizeSnapshot(snapshot: StoreSnapshot): StoreSnapshot {
  return ensureCalendarsForEvents({
    events: migrateStoredEvents(snapshot.events).items,
    calendars: migrateStoredCalendars(snapshot.calendars).items,
    defaultCalendarId: snapshot.defaultCalendarId,
  });
}

export interface VerifyResult {
  ok: boolean;
  reason: string;
}

/** Bandingkan snapshot sumber dengan hasil baca-balik SQLite. */
export function verifySnapshot(source: StoreSnapshot, readBack: StoreSnapshot): VerifyResult {
  if (readBack.events.length !== source.events.length) {
    return {
      ok: false,
      reason: `jumlah acara ${readBack.events.length} != sumber ${source.events.length}`,
    };
  }
  if (readBack.calendars.length !== source.calendars.length) {
    return {
      ok: false,
      reason: `jumlah kalender ${readBack.calendars.length} != sumber ${source.calendars.length}`,
    };
  }
  const sourceIds = new Set(source.events.map((e) => e.id));
  for (const ev of readBack.events) {
    if (!sourceIds.has(ev.id)) return { ok: false, reason: `acara asing ${ev.id}` };
  }
  const calendarIds = new Set(readBack.calendars.map((c) => c.id));
  for (const ev of readBack.events) {
    if (!calendarIds.has(ev.category)) {
      return { ok: false, reason: `acara ${ev.id} menunjuk kalender hilang ${ev.category}` };
    }
  }
  if (snapshotChecksum(source) !== snapshotChecksum(readBack)) {
    return { ok: false, reason: 'checksum payload berbeda' };
  }
  return { ok: true, reason: '' };
}

interface MigrationState {
  state: 'done' | 'failed' | 'rollback';
  version: string;
  at: string;
  reason?: string;
}

function readState(): MigrationState | null {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as MigrationState) : null;
  } catch {
    return null;
  }
}

function writeState(state: MigrationState): void {
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Status hanya penanda; data utama tidak bergantung padanya.
  }
}

/**
 * Backup mentah localStorage sebelum migrasi. Mengembalikan false bila
 * backup tidak bisa ditulis — migrasi wajib batal, data lama utuh.
 */
export function backupLocalStorageBeforeMigration(now: Date = new Date()): boolean {
  try {
    const eventsRaw = window.localStorage.getItem(EVENTS_KEY);
    const calendarsRaw = window.localStorage.getItem(CALENDARS_KEY);
    if (eventsRaw !== null) {
      window.localStorage.setItem(`${EVENTS_KEY}_pre_sqlite_backup`, eventsRaw);
    }
    if (calendarsRaw !== null) {
      window.localStorage.setItem(`${CALENDARS_KEY}_pre_sqlite_backup`, calendarsRaw);
    }
    window.localStorage.setItem(
      BACKUP_MANIFEST_KEY,
      JSON.stringify({
        at: now.toISOString(),
        eventsBytes: eventsRaw?.length ?? 0,
        calendarsBytes: calendarsRaw?.length ?? 0,
      })
    );
    // Verifikasi backup benar-benar terbaca sama persis.
    if (
      eventsRaw !== null &&
      window.localStorage.getItem(`${EVENTS_KEY}_pre_sqlite_backup`) !== eventsRaw
    ) {
      return false;
    }
    if (
      calendarsRaw !== null &&
      window.localStorage.getItem(`${CALENDARS_KEY}_pre_sqlite_backup`) !== calendarsRaw
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/* ------------------------- lapisan plugin native ------------------------ */

interface SqliteDb {
  open(): Promise<void>;
  execute(statements: string, transaction?: boolean): Promise<unknown>;
  run(statement: string, values?: unknown[], transaction?: boolean): Promise<unknown>;
  query(statement: string, values?: unknown[]): Promise<{ values?: Record<string, unknown>[] }>;
  beginTransaction(): Promise<unknown>;
  commitTransaction(): Promise<unknown>;
  rollbackTransaction(): Promise<unknown>;
  isTransactionActive(): Promise<{ result?: boolean }>;
}

let dbPromise: Promise<SqliteDb> | null = null;

async function openDb(): Promise<SqliteDb> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const mod = await import('@capacitor-community/sqlite');
      const sqlite = new mod.SQLiteConnection(mod.CapacitorSQLite);
      const consistency = await sqlite.checkConnectionsConsistency().catch(() => ({ result: false }));
      const existing = await sqlite.isConnection(SQLITE_DB_NAME, false).catch(() => ({ result: false }));
      const db =
        consistency.result && existing.result
          ? await sqlite.retrieveConnection(SQLITE_DB_NAME, false)
          : await sqlite.createConnection(
              SQLITE_DB_NAME,
              false,
              'no-encryption',
              SQLITE_SCHEMA_VERSION,
              false
            );
      await db.open();
      for (const stmt of SQLITE_SCHEMA) await db.execute(stmt, false);
      return db as unknown as SqliteDb;
    })();
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

async function readMeta(db: SqliteDb, key: string): Promise<string | null> {
  const res = await db.query('SELECT value FROM meta WHERE key = ?', [key]);
  const value = res.values?.[0]?.value;
  return typeof value === 'string' ? value : null;
}

async function readSnapshot(db: SqliteDb): Promise<StoreSnapshot> {
  const calRes = await db.query('SELECT payload FROM calendars ORDER BY sort_order ASC');
  const evRes = await db.query('SELECT payload FROM events ORDER BY sort_order ASC');
  const calendarsRaw = (calRes.values ?? []).map((r) => JSON.parse(String(r.payload)));
  const eventsRaw = (evRes.values ?? []).map((r) => JSON.parse(String(r.payload)));
  const calendars = migrateStoredCalendars(calendarsRaw).items;
  const events = migrateStoredEvents(eventsRaw).items;
  const defaultCalendarId = (await readMeta(db, 'default_calendar_id')) ?? 'personal';
  return ensureCalendarsForEvents({ events, calendars, defaultCalendarId });
}

/** Tulis snapshot dalam satu transaksi + verifikasi baca-balik sebelum commit. */
async function writeSnapshotVerified(db: SqliteDb, snapshot: StoreSnapshot): Promise<void> {
  const clean = normalizeSnapshot(snapshot);
  await db.beginTransaction();
  try {
    await db.run('DELETE FROM events', [], false);
    await db.run('DELETE FROM calendars', [], false);
    for (let i = 0; i < clean.calendars.length; i++) {
      const cal = clean.calendars[i];
      await db.run(
        `INSERT INTO calendars (id, uid, label, color, source, external_id, updated_at, sort_order, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cal.id,
          cal.uid ?? null,
          cal.label,
          cal.color,
          cal.source ?? null,
          cal.externalId ?? null,
          cal.updatedAt ?? null,
          i,
          JSON.stringify(cal),
        ],
        false
      );
    }
    for (let i = 0; i < clean.events.length; i++) {
      const ev = clean.events[i];
      await db.run(
        `INSERT INTO events (id, uid, calendar_id, title, date, end_date, deleted_at, updated_at, source, external_id, sort_order, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ev.id,
          ev.uid ?? null,
          ev.category,
          ev.title,
          ev.date,
          ev.endDate ?? null,
          ev.deletedAt ?? null,
          ev.updatedAt ?? null,
          ev.source ?? null,
          ev.externalId ?? null,
          i,
          JSON.stringify(ev),
        ],
        false
      );
    }
    await db.run(
      `INSERT INTO meta (key, value) VALUES ('default_calendar_id', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [clean.defaultCalendarId],
      false
    );
    const readBack = await readSnapshot(db);
    const verify = verifySnapshot(clean, readBack);
    if (!verify.ok) throw new Error(`verifikasi SQLite gagal: ${verify.reason}`);
    await db.commitTransaction();
  } catch (err) {
    const active = await db.isTransactionActive().catch(() => ({ result: false }));
    if (active.result) await db.rollbackTransaction().catch(() => undefined);
    throw err;
  }
}

export interface InitResult {
  status: StorageStatus;
  /** Snapshot dari SQLite bila mode sqlite; null = pakai data localStorage saat ini. */
  snapshot: StoreSnapshot | null;
}

/**
 * Inisialisasi penyimpanan saat aplikasi dibuka.
 * `local` = snapshot yang sudah dimuat dari localStorage (tampil instan).
 */
export async function initSqliteStore(
  local: StoreSnapshot,
  appVersion: string
): Promise<InitResult> {
  const localStatus = (message: string): StorageStatus => ({
    mode: 'localstorage',
    migrated: false,
    eventCount: local.events.length,
    calendarCount: local.calendars.length,
    message,
    lastSavedAt: null,
  });

  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return {
      status: localStatus('Di web data tersimpan di peramban ini; SQLite aktif di aplikasi Android.'),
      snapshot: null,
    };
  }

  const prior = readState();
  if (prior?.state === 'failed' && prior.version === appVersion) {
    return {
      status: localStatus(
        `Migrasi SQLite pernah gagal di versi ini (${prior.reason ?? 'tanpa rincian'}); data aman di penyimpanan lama dan tidak dicoba berulang.`
      ),
      snapshot: null,
    };
  }

  try {
    const db = await openDb();
    const migratedAt = await readMeta(db, 'migrated_at');

    if (migratedAt) {
      // Sudah termigrasi: SQLite sumber utama.
      const snapshot = await readSnapshot(db);
      if (snapshot.calendars.length === 0) {
        throw new Error('SQLite kosong padahal sudah termigrasi');
      }
      return {
        status: {
          mode: 'sqlite',
          migrated: true,
          eventCount: snapshot.events.length,
          calendarCount: snapshot.calendars.length,
          message: '',
          lastSavedAt: await readMeta(db, 'last_saved_at'),
        },
        snapshot,
      };
    }

    // Migrasi satu kali: backup dulu, batal bila backup gagal.
    if (!backupLocalStorageBeforeMigration()) {
      writeState({
        state: 'failed',
        version: appVersion,
        at: new Date().toISOString(),
        reason: 'backup localStorage gagal ditulis',
      });
      return {
        status: localStatus('Migrasi SQLite dibatalkan: backup data lama gagal ditulis, data tidak diubah.'),
        snapshot: null,
      };
    }

    await writeSnapshotVerified(db, local);
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO meta (key, value) VALUES ('migrated_at', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [now],
      false
    );
    await db.run(
      `INSERT INTO meta (key, value) VALUES ('last_saved_at', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [now],
      false
    );
    writeState({ state: 'done', version: appVersion, at: now });
    const snapshot = normalizeSnapshot(local);
    return {
      status: {
        mode: 'sqlite',
        migrated: true,
        eventCount: snapshot.events.length,
        calendarCount: snapshot.calendars.length,
        message: '',
        lastSavedAt: now,
      },
      snapshot,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    const wasDone = prior?.state === 'done';
    writeState({
      state: wasDone ? 'rollback' : 'failed',
      version: appVersion,
      at: new Date().toISOString(),
      reason,
    });
    return {
      status: localStatus(
        wasDone
          ? `SQLite tidak bisa dibaca (${reason}); memakai salinan cadangan penyimpanan lama, data tidak hilang.`
          : `Migrasi SQLite gagal dan di-rollback (${reason}); data aman di penyimpanan lama.`
      ),
      snapshot: null,
    };
  }
}

let saveChain: Promise<void> = Promise.resolve();

/** Simpan snapshot ke SQLite (antre, tidak tumpang tindih). */
export function saveSqliteSnapshot(
  snapshot: StoreSnapshot
): Promise<{ ok: boolean; savedAt: string | null; message: string }> {
  const task = saveChain.then(async () => {
    try {
      const db = await openDb();
      await writeSnapshotVerified(db, snapshot);
      const now = new Date().toISOString();
      await db.run(
        `INSERT INTO meta (key, value) VALUES ('last_saved_at', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [now],
        false
      );
      return { ok: true, savedAt: now, message: '' };
    } catch (err) {
      return {
        ok: false,
        savedAt: null,
        message: err instanceof Error ? err.message : String(err),
      };
    }
  });
  saveChain = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}
