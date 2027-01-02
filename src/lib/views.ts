import {
  formatDateKey,
  getHolidaysForDate,
  parseDateKey,
  type HolidayItem,
  type HolidayRegion,
} from '../data/holidays';
import { getDaySummary, type HijriMethod } from './calendarMath';
import { getEventsForDate, type CalendarEvent } from './events';

/** Monday (local) of the week containing `date`. */
export function mondayOf(date: Date): Date {
  const offset = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset);
}

export function addDaysLocal(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

export function weekDates(date: Date): Date[] {
  const monday = mondayOf(date);
  return Array.from({ length: 7 }, (_, i) => addDaysLocal(monday, i));
}

export function timeToMinutes(time?: string): number | null {
  if (!time) return null;
  const m = time.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export interface TimedBlock {
  event: CalendarEvent;
  startMin: number;
  endMin: number;
  lane: number;
  lanes: number;
}

/**
 * Lays timed events of one day into side-by-side lanes when they overlap.
 * Missing/invalid end time defaults to one hour; minimum height 30 minutes.
 */
export function layoutTimedEvents(events: CalendarEvent[]): TimedBlock[] {
  const blocks = events
    .map((event) => {
      const startMin = timeToMinutes(event.time);
      if (startMin === null) return null;
      const rawEnd = timeToMinutes(event.endTime);
      const endMin = Math.min(24 * 60, Math.max(startMin + 30, rawEnd ?? startMin + 60));
      return { event, startMin, endMin, lane: 0, lanes: 1 };
    })
    .filter((b): b is TimedBlock => b !== null)
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  let cluster: TimedBlock[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const laneEnds: number[] = [];
    for (const block of cluster) {
      let lane = laneEnds.findIndex((end) => end <= block.startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(block.endMin);
      } else {
        laneEnds[lane] = block.endMin;
      }
      block.lane = lane;
    }
    for (const block of cluster) block.lanes = Math.max(1, laneEnds.length);
    cluster = [];
    clusterEnd = -1;
  };
  for (const block of blocks) {
    if (cluster.length > 0 && block.startMin >= clusterEnd) flush();
    cluster.push(block);
    clusterEnd = Math.max(clusterEnd, block.endMin);
  }
  flush();
  return blocks;
}

export interface DayGroup {
  dateKey: string;
  date: Date;
  events: CalendarEvent[];
}

/** Upcoming days (from today, `horizonDays` ahead) that actually have events. */
export function groupSchedule(
  events: CalendarEvent[],
  todayKey: string,
  horizonDays = 60
): DayGroup[] {
  const start = parseDateKey(todayKey);
  const groups: DayGroup[] = [];
  for (let i = 0; i <= horizonDays; i++) {
    const date = addDaysLocal(start, i);
    const dateKey = formatDateKey(date);
    const dayEvents = getEventsForDate(events, dateKey);
    if (dayEvents.length > 0) groups.push({ dateKey, date, events: dayEvents });
  }
  return groups;
}

export interface IslamicDayNote {
  label: string;
  tag: string;
  tone: 'normal' | 'fasting' | 'isbat' | 'prohibited';
}

const ISLAMIC_MAJOR_EVENTS = new Set([
  'Tahun Baru Hijriah',
  "Tasu'a",
  'Asyura',
  'Maulid Nabi Muhammad SAW',
  "Isra' Mi'raj",
  "Nisfu Sya'ban",
  "Nuzulul Qur'an",
  'Hari Tarwiyah',
  'Hari Arafah',
]);

/** Extracts notable Islamic calendar notes matching IslamicNotesCard.tsx logic. */
export function getIslamicNotesForDate(
  date: Date,
  hijriMethod: HijriMethod,
  hijriOffset: number,
  maghribRollover: boolean
): IslamicDayNote[] {
  const s = getDaySummary(date, hijriMethod, hijriOffset, maghribRollover);
  const notes: IslamicDayNote[] = [];

  if (s.hijri.isSidangIsbat) {
    notes.push({
      label:
        s.hijri.month === 9
          ? 'Awal Ramadan'
          : s.hijri.month === 10
            ? '1 Syawal (Idul Fitri)'
            : '10 Dzulhijjah (Idul Adha)',
      tag: 'Menunggu Sidang Isbat',
      tone: 'isbat',
    });
  }

  for (const ev of s.hijri.events) {
    const isProhibited = s.hijri.isFastingProhibited && ev.includes('Tasyrik');
    if (isProhibited || ISLAMIC_MAJOR_EVENTS.has(ev)) {
      notes.push({
        label: ev,
        tag: `${s.hijri.day} ${s.hijri.monthName}`,
        tone: isProhibited
          ? 'prohibited'
          : ev.includes('Tasu') || ev.includes('Asyura') || ev.includes('Arafah') || ev.includes('Tarwiyah')
            ? 'fasting'
            : 'normal',
      });
    }
  }

  if (s.hijri.month === 10 && s.hijri.day === 2) {
    notes.push({
      label: 'Mulai Puasa Sunnah Syawal (6 hari)',
      tag: `2–7 ${s.hijri.monthName}`,
      tone: 'fasting',
    });
  }

  return notes;
}

export interface YearScheduleGroup {
  dateKey: string;
  date: Date;
  holidays: HolidayItem[];
  islamicNotes: IslamicDayNote[];
  events: CalendarEvent[];
}

export interface BuildYearScheduleOptions {
  region: HolidayRegion;
  showHolidays: boolean;
  showIslamicNotes?: boolean;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
}

/**
 * Full-year (1 Jan – 31 Des) schedule uniting user events/reminders/notes
 * (including recurring), Libur Nasional, Cuti Bersama, and Catatan Penting Islam.
 */
export function buildYearSchedule(
  year: number,
  events: CalendarEvent[],
  options: BuildYearScheduleOptions
): YearScheduleGroup[] {
  const {
    region,
    showHolidays,
    showIslamicNotes = true,
    hijriMethod,
    hijriOffset,
    maghribRollover,
  } = options;
  const groups: YearScheduleGroup[] = [];
  const cursor = new Date(year, 0, 1);

  while (cursor.getFullYear() === year) {
    const date = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    const dateKey = formatDateKey(date);
    const holidays = showHolidays ? getHolidaysForDate(dateKey, region) : [];
    const islamicNotes = showIslamicNotes
      ? getIslamicNotesForDate(date, hijriMethod, hijriOffset, maghribRollover)
      : [];
    const dayEvents = getEventsForDate(events, dateKey);

    if (holidays.length > 0 || islamicNotes.length > 0 || dayEvents.length > 0) {
      groups.push({ dateKey, date, holidays, islamicNotes, events: dayEvents });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return groups;
}

export interface ReminderOccurrence {
  event: CalendarEvent;
  dateKey: string;
  date: Date;
  done: boolean;
}

export type ReminderBucket = 'overdue' | 'today' | 'tomorrow' | 'week';

export function isReminderDone(event: CalendarEvent, dateKey: string): boolean {
  return Boolean(event.completedDates?.includes(dateKey));
}

/** Returns a copy of the event with one occurrence toggled done/not-done. */
export function toggleReminderDone(event: CalendarEvent, dateKey: string): CalendarEvent {
  const done = new Set(event.completedDates ?? []);
  if (done.has(dateKey)) done.delete(dateKey);
  else done.add(dateKey);
  return { ...event, completedDates: [...done].sort() };
}

/**
 * Reminder occurrences grouped Lewat / Hari ini / Besok / Minggu ini.
 * Looks back 30 days for unfinished overdue items and ahead to the end of
 * the current (Monday-first) week. Done items stay visible in their bucket
 * so they can be un-ticked, except old done overdue items are dropped.
 */
export function groupReminders(
  events: CalendarEvent[],
  todayKey: string
): Record<ReminderBucket, ReminderOccurrence[]> {
  const reminders = events.filter((ev) => ev.category === 'reminder');
  const today = parseDateKey(todayKey);
  const tomorrowKey = formatDateKey(addDaysLocal(today, 1));
  const weekEnd = addDaysLocal(mondayOf(today), 6);
  const buckets: Record<ReminderBucket, ReminderOccurrence[]> = {
    overdue: [],
    today: [],
    tomorrow: [],
    week: [],
  };
  for (let i = -30; ; i++) {
    const date = addDaysLocal(today, i);
    if (date > weekEnd && i > 1) break;
    const dateKey = formatDateKey(date);
    for (const event of getEventsForDate(reminders, dateKey)) {
      const done = isReminderDone(event, dateKey);
      const occ: ReminderOccurrence = { event, dateKey, date, done };
      if (dateKey < todayKey) {
        if (!done) buckets.overdue.push(occ);
      } else if (dateKey === todayKey) buckets.today.push(occ);
      else if (dateKey === tomorrowKey) buckets.tomorrow.push(occ);
      else if (date <= weekEnd) buckets.week.push(occ);
    }
    if (date >= weekEnd && i >= 1) break;
  }
  const byTime = (a: ReminderOccurrence, b: ReminderOccurrence) =>
    a.dateKey.localeCompare(b.dateKey) ||
    (a.event.time ?? '99:99').localeCompare(b.event.time ?? '99:99');
  for (const key of Object.keys(buckets) as ReminderBucket[]) buckets[key].sort(byTime);
  return buckets;
}
