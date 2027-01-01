import { formatDateKey, parseDateKey } from '../data/holidays';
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
