// Pengingat yang benar-benar bunyi lewat plugin resmi Capacitor LocalNotifications.
// Alasan pilihan: manifest plugin (POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM,
// RECEIVE_BOOT_COMPLETED + receiver pemulihan setelah restart) ter-merge ke APK
// hasil CI tanpa mengubah workflow. Companion Kotlin di android-native/ tidak
// disalin CI ke APK, jadi AlarmManager native di sana tidak akan pernah bunyi.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { CalendarEvent } from './events';
import { getEventsForDate } from './events';
import { formatDateKey as toDateKey } from '../data/holidays';

export const REMINDER_OPTIONS: Array<{ minutes: number; label: string }> = [
  { minutes: 0, label: 'Tepat waktu' },
  { minutes: 5, label: '5 menit' },
  { minutes: 10, label: '10 menit' },
  { minutes: 15, label: '15 menit' },
  { minutes: 30, label: '30 menit' },
  { minutes: 60, label: '1 jam' },
  { minutes: 1440, label: '1 hari' },
];

export const REMINDER_CUSTOM_OPTIONS: Array<{ minutes: number; label: string }> = [
  { minutes: 120, label: '2 jam' },
  { minutes: 180, label: '3 jam' },
  { minutes: 2880, label: '2 hari' },
  { minutes: 10080, label: '1 minggu' },
];

export function reminderLabel(minutes: number): string {
  const all = [...REMINDER_OPTIONS, ...REMINDER_CUSTOM_OPTIONS];
  const found = all.find((o) => o.minutes === minutes);
  if (found) return minutes === 0 ? 'Tepat waktu' : `${found.label} sebelum`;
  if (minutes % 1440 === 0) return `${minutes / 1440} hari sebelum`;
  if (minutes % 60 === 0) return `${minutes / 60} jam sebelum`;
  return `${minutes} menit sebelum`;
}

export interface NotifPrefs {
  sound: boolean;
  vibrate: boolean;
  morningSummary: boolean;
}

export interface NotifStatus {
  native: boolean;
  permission: 'granted' | 'denied' | 'prompt' | 'unknown';
  exactAlarm: boolean | null; // null = tidak diketahui / web
  scheduled: number;
}

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

const ACTION_TYPE_ID = 'TANGGALAN_REMINDER';
const HORIZON_DAYS = 90;
const MAX_NOTIFICATIONS = 220;
const MORNING_DAYS = 14;

function channelId(prefs: NotifPrefs): string {
  return `pengingat-${prefs.sound ? 'bunyi' : 'senyap'}-${prefs.vibrate ? 'getar' : 'diam'}`;
}

function hashId(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 2000000000) + 1;
}

export function eventReminders(event: CalendarEvent): number[] {
  if (Array.isArray(event.remindersMinutes) && event.remindersMinutes.length > 0) {
    return [...new Set(event.remindersMinutes)].sort((a, b) => a - b);
  }
  if (typeof event.reminderMinutes === 'number') return [event.reminderMinutes];
  return [];
}

function occurrenceStart(event: CalendarEvent, dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (event.time) {
    const [hh, mm] = event.time.split(':').map(Number);
    return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0);
  }
  // Acara seharian: pengingat dihitung dari jam 08.00 pagi hari itu.
  return new Date(y, m - 1, d, 8, 0, 0, 0);
}

function bodyText(event: CalendarEvent, start: Date, minutesBefore: number): string {
  const jam = event.time
    ? start.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.')
    : 'Seharian';
  const kapan =
    minutesBefore === 0
      ? 'Sekarang'
      : minutesBefore >= 1440
        ? `${Math.round(minutesBefore / 1440)} hari lagi`
        : minutesBefore >= 60
          ? `${Math.round(minutesBefore / 60)} jam lagi`
          : `${minutesBefore} menit lagi`;
  return [kapan, jam, event.location].filter(Boolean).join(' · ');
}

let actionTypesReady = false;

async function ensureChannelsAndActions(prefs: NotifPrefs): Promise<void> {
  if (!actionTypesReady) {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: ACTION_TYPE_ID,
          actions: [
            { id: 'done', title: 'Selesai' },
            { id: 'snooze', title: 'Tunda 10 mnt' },
            { id: 'open', title: 'Buka', foreground: true },
          ],
        },
      ],
    });
    actionTypesReady = true;
  }
  // Channel tidak bisa diubah setelah dibuat, jadi kombinasi bunyi/getar
  // memakai id channel sendiri-sendiri.
  await LocalNotifications.createChannel({
    id: channelId(prefs),
    name: 'Pengingat acara',
    description: 'Pengingat acara dan ringkasan pagi Tanggalan',
    // Bunyi mati memakai importance lebih rendah agar tidak berdering.
    importance: prefs.sound ? 5 : 3,
    visibility: 1,
    vibration: prefs.vibrate,
  });
}

export async function getNotifStatus(): Promise<NotifStatus> {
  if (!isNativeApp()) {
    return { native: false, permission: 'unknown', exactAlarm: null, scheduled: 0 };
  }
  try {
    const perm = await LocalNotifications.checkPermissions();
    let exact: boolean | null = null;
    try {
      const r = await LocalNotifications.checkExactNotificationSetting();
      exact = r.exact_alarm === 'granted';
    } catch {
      exact = null;
    }
    const pending = await LocalNotifications.getPending();
    return {
      native: true,
      permission: perm.display === 'prompt-with-rationale' ? 'prompt' : perm.display,
      exactAlarm: exact,
      scheduled: pending.notifications.length,
    };
  } catch {
    return { native: true, permission: 'unknown', exactAlarm: null, scheduled: 0 };
  }
}

export async function requestNotifPermission(): Promise<NotifStatus> {
  if (isNativeApp()) {
    try {
      await LocalNotifications.requestPermissions();
    } catch {
      /* status dibaca ulang di bawah */
    }
  }
  return getNotifStatus();
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch {
    /* pengguna bisa membuka dari Setelan Android */
  }
}

/**
 * Pasang ulang semua pengingat dari data acara saat ini.
 * Edit/hapus acara otomatis membatalkan jadwal lama karena semua
 * notifikasi terjadwal dibersihkan lalu dipasang ulang dari data terbaru.
 * Berulang: tiap kejadian dalam 90 hari ke depan dapat pengingatnya sendiri.
 */
export async function syncReminders(
  events: CalendarEvent[],
  prefs: NotifPrefs
): Promise<NotifStatus> {
  if (!isNativeApp()) return getNotifStatus();
  const status = await getNotifStatus();
  if (status.permission !== 'granted') return status;
  try {
    await ensureChannelsAndActions(prefs);
    await LocalNotifications.cancelAll();

    const now = new Date();
    const notifications: Array<Record<string, unknown>> = [];
    const seen = new Set<number>();

    for (let offset = 0; offset < HORIZON_DAYS && notifications.length < MAX_NOTIFICATIONS; offset++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const dateKey = toDateKey(day);
      for (const event of getEventsForDate(events, dateKey)) {
        // Acara multi-hari hanya diingatkan pada hari mulainya.
        if (event.repeat === 'none' && event.endDate && dateKey !== event.date) continue;
        const reminders = eventReminders(event);
        if (reminders.length === 0) continue;
        if (event.completedDates?.includes(dateKey)) continue;
        const start = occurrenceStart(event, dateKey);
        for (const minutes of reminders) {
          const at = new Date(start.getTime() - minutes * 60000);
          if (at.getTime() <= now.getTime() + 5000) continue;
          const id = hashId(`${event.id}|${dateKey}|${minutes}`);
          if (seen.has(id)) continue;
          seen.add(id);
          notifications.push({
            id,
            title: event.title,
            body: bodyText(event, start, minutes),
            schedule: { at, allowWhileIdle: true },
            channelId: channelId(prefs),
            actionTypeId: ACTION_TYPE_ID,
            extra: { kind: 'reminder', eventId: event.id, dateKey, minutes },
          });
          if (notifications.length >= MAX_NOTIFICATIONS) break;
        }
        if (notifications.length >= MAX_NOTIFICATIONS) break;
      }
    }

    if (prefs.morningSummary) {
      for (let offset = 0; offset < MORNING_DAYS; offset++) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 6, 0, 0, 0);
        if (day.getTime() <= now.getTime() + 5000) continue;
        const dateKey = toDateKey(day);
        const todays = getEventsForDate(events, dateKey).filter(
          (e) => !e.completedDates?.includes(dateKey)
        );
        const titles = todays.slice(0, 3).map((e) => e.title).join(', ');
        const id = hashId(`pagi|${dateKey}`);
        if (seen.has(id)) continue;
        seen.add(id);
        notifications.push({
          id,
          title: 'Ringkasan pagi',
          body:
            todays.length === 0
              ? 'Tidak ada acara hari ini. Selamat beraktivitas.'
              : `${todays.length} acara hari ini: ${titles}${todays.length > 3 ? ', …' : ''}`,
          schedule: { at: day, allowWhileIdle: true },
          channelId: channelId(prefs),
          extra: { kind: 'morning', dateKey },
        });
      }
    }

    if (notifications.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await LocalNotifications.schedule({ notifications: notifications as any });
    }
  } catch {
    /* kegagalan jadwal tidak boleh menjatuhkan aplikasi; status tetap terbaca */
  }
  return getNotifStatus();
}

export interface ReminderAction {
  actionId: string;
  eventId?: string;
  dateKey?: string;
  minutes?: number;
  kind?: string;
}

/** Dengarkan aksi Selesai / Tunda / Buka dari notifikasi sistem. */
export async function listenReminderActions(
  handler: (action: ReminderAction) => void
): Promise<() => void> {
  if (!isNativeApp()) return () => undefined;
  const handle = await LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (event) => {
      const extra = (event.notification.extra ?? {}) as Record<string, unknown>;
      handler({
        actionId: event.actionId,
        eventId: typeof extra.eventId === 'string' ? extra.eventId : undefined,
        dateKey: typeof extra.dateKey === 'string' ? extra.dateKey : undefined,
        minutes: typeof extra.minutes === 'number' ? extra.minutes : undefined,
        kind: typeof extra.kind === 'string' ? extra.kind : undefined,
      });
    }
  );
  return () => {
    void handle.remove();
  };
}

/** Tunda satu pengingat 10 menit dari sekarang. */
export async function snoozeReminder(
  event: CalendarEvent,
  dateKey: string,
  minutes: number,
  prefs: NotifPrefs
): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await ensureChannelsAndActions(prefs);
    const start = occurrenceStart(event, dateKey);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashId(`tunda|${event.id}|${dateKey}|${Date.now()}`),
          title: event.title,
          body: bodyText(event, start, minutes),
          schedule: { at: new Date(Date.now() + 10 * 60000), allowWhileIdle: true },
          channelId: channelId(prefs),
          actionTypeId: ACTION_TYPE_ID,
          extra: { kind: 'reminder', eventId: event.id, dateKey, minutes },
        },
      ],
    });
  } catch {
    /* abaikan */
  }
}
