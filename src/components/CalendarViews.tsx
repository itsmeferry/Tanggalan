import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { formatDateKey, getHolidaysForDate, type HolidayRegion } from '../data/holidays';
import { MONTH_NAMES, WEEKDAY_FULL, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { getDaySummary, type HijriMethod } from '../lib/calendarMath';
import {
  calendarMeta,
  EVENT_CATEGORY_META,
  getEventsForDate,
  type CalendarEvent,
} from '../lib/events';
import { triggerHaptic } from '../lib/haptics';
import {
  addDaysLocal,
  groupReminders,
  groupSchedule,
  layoutTimedEvents,
  weekDates,
  type ReminderBucket,
} from '../lib/views';

export type CalendarViewKind = 'week' | 'day' | 'schedule' | 'reminders';

interface CalendarViewsProps {
  kind: CalendarViewKind;
  selectedDate: Date;
  todayKey: string;
  events: CalendarEvent[];
  lang: LangCode;
  region: HolidayRegion;
  showHolidays: boolean;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  hapticsEnabled: boolean;
  onSelectDate: (date: Date) => void;
  onOpenEvent: (ev: CalendarEvent, occurrenceDateKey?: string) => void;
  onToggleReminder: (ev: CalendarEvent, dateKey: string) => void;
  onAddReminder: () => void;
}

const HOUR_PX = 52;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fmtTime = (t?: string) => (t ?? '').replace(':', '.');

function useNowMinutes(): number {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);
  return now.getHours() * 60 + now.getMinutes();
}

/** Horizontal swipe (left/right) without fighting vertical scroll. */
function useSwipe(onPrev: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0) onNext();
        else onPrev();
      }
    },
  };
}

const EventCard: React.FC<{
  ev: CalendarEvent;
  occurrenceDateKey?: string;
  onEdit: (ev: CalendarEvent, occurrenceDateKey?: string) => void;
  index?: number;
}> = ({ ev, occurrenceDateKey, onEdit, index = 0 }) => {
  const meta = calendarMeta(ev.category);
  const timeLabel = ev.time
    ? ev.endTime
      ? `${fmtTime(ev.time)} – ${fmtTime(ev.endTime)}`
      : fmtTime(ev.time)
    : 'Seharian';
  const sub = [ev.location, ev.notes, meta.label].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      className="t-event-card t-view-in"
      style={{
        backgroundColor: meta.solid,
        color: meta.onSolid,
        animationDelay: `${Math.min(index, 8) * 35}ms`,
      }}
      onClick={() => onEdit(ev, occurrenceDateKey)}
    >
      <small>
        {timeLabel}
        {ev.repeat !== 'none' ? ' · berulang' : ''}
      </small>
      <b>
        {ev.emoji ? `${ev.emoji} ` : ''}
        {ev.title}
      </b>
      {sub && <span>{sub}</span>}
    </button>
  );
};

const HolidayCards: React.FC<{ dateKey: string; region: HolidayRegion; show: boolean }> = ({
  dateKey,
  region,
  show,
}) => {
  if (!show) return null;
  return (
    <>
      {getHolidaysForDate(dateKey, region).map((h) => (
        <div
          key={`${h.date}-${h.name}`}
          className="t-event-card is-static t-view-in"
          style={
            h.type === 'national'
              ? { backgroundColor: '#E05252', color: '#FFFFFF' }
              : { backgroundColor: '#F2B63C', color: '#3A2A05' }
          }
        >
          <small>{h.type === 'national' ? 'Seharian · Libur Nasional' : 'Seharian · Cuti Bersama'}</small>
          <b>{h.name}</b>
        </div>
      ))}
    </>
  );
};

interface TimelineProps {
  days: Date[];
  events: CalendarEvent[];
  todayKey: string;
  selectedKey: string;
  onOpenEvent: (ev: CalendarEvent, occurrenceDateKey?: string) => void;
  wide?: boolean;
}

const Timeline: React.FC<TimelineProps> = ({
  days,
  events,
  todayKey,
  selectedKey,
  onOpenEvent,
  wide = false,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const nowMin = useNowMinutes();
  const todayInRange = days.some((d) => formatDateKey(d) === todayKey);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetMin = todayInRange ? Math.max(0, nowMin - 90) : 6 * 60;
    el.scrollTop = (targetMin / 60) * HOUR_PX;
    // Only position once per mounted view/range.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0] ? formatDateKey(days[0]) : '', days.length]);

  return (
    <div ref={scrollRef} className="t-timeline-scroll" aria-label="Garis waktu per jam">
      <div className="t-timeline" style={{ height: 24 * HOUR_PX }}>
        {Array.from({ length: 24 }, (_, h) => (
          <div key={h} className="t-timeline-hour" style={{ top: h * HOUR_PX }}>
            <span>{String(h).padStart(2, '0')}.00</span>
          </div>
        ))}
        <div
          className="t-timeline-cols"
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        >
          {days.map((day) => {
            const key = formatDateKey(day);
            const blocks = layoutTimedEvents(getEventsForDate(events, key));
            return (
              <div
                key={key}
                className={`t-timeline-col${key === selectedKey ? ' is-selected' : ''}`}
              >
                {blocks.map((block) => {
                  const meta = calendarMeta(block.event.category);
                  const width = 100 / block.lanes;
                  return (
                    <button
                      key={`${block.event.id}-${key}`}
                      type="button"
                      className="t-timeline-block"
                      style={{
                        top: (block.startMin / 60) * HOUR_PX + 1,
                        height: Math.max(26, ((block.endMin - block.startMin) / 60) * HOUR_PX - 3),
                        left: `calc(${block.lane * width}% + 1px)`,
                        width: `calc(${width}% - 2px)`,
                        backgroundColor: meta.solid,
                        color: meta.onSolid,
                      }}
                      onClick={() => onOpenEvent(block.event, key)}
                      aria-label={`${block.event.title} ${fmtTime(block.event.time)}`}
                    >
                      <b>
                        {block.event.emoji ? `${block.event.emoji} ` : ''}
                        {block.event.title}
                      </b>
                      {wide && (
                        <small>
                          {fmtTime(block.event.time)}
                          {block.event.endTime ? ` – ${fmtTime(block.event.endTime)}` : ''}
                          {block.event.location ? ` · ${block.event.location}` : ''}
                        </small>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        {todayInRange && (
          <div
            className="t-now-line"
            style={{ top: (nowMin / 60) * HOUR_PX }}
            aria-label={`Sekarang ${String(Math.floor(nowMin / 60)).padStart(2, '0')}.${String(nowMin % 60).padStart(2, '0')}`}
          >
            <span>
              {String(Math.floor(nowMin / 60)).padStart(2, '0')}.
              {String(nowMin % 60).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export const CalendarViews: React.FC<CalendarViewsProps> = (props) => {
  const {
    kind,
    selectedDate,
    todayKey,
    events,
    lang,
    region,
    showHolidays,
    hijriMethod,
    hijriOffset,
    maghribRollover,
    hapticsEnabled,
    onSelectDate,
    onOpenEvent,
    onToggleReminder,
    onAddReminder,
  } = props;
  const selectedKey = formatDateKey(selectedDate);
  const summary = useMemo(
    () => getDaySummary(selectedDate, hijriMethod, hijriOffset, maghribRollover),
    [selectedDate, hijriMethod, hijriOffset, maghribRollover]
  );

  const move = (deltaDays: number) => {
    triggerHaptic('tick', hapticsEnabled);
    onSelectDate(addDaysLocal(selectedDate, deltaDays));
  };
  const swipeWeek = useSwipe(() => move(-7), () => move(7));
  const swipeDay = useSwipe(() => move(-1), () => move(1));

  const navButtons = (delta: number, label: string) => (
    <div className="t-view-nav">
      <button type="button" aria-label={`${label} sebelumnya`} onClick={() => move(-delta)}>
        <ChevronLeft size={22} />
      </button>
      <button type="button" aria-label={`${label} berikutnya`} onClick={() => move(delta)}>
        <ChevronRight size={22} />
      </button>
    </div>
  );

  if (kind === 'week') {
    const days = weekDates(selectedDate);
    const allDay = days.flatMap((day) => {
      const key = formatDateKey(day);
      const items = getEventsForDate(events, key).filter((ev) => !ev.time);
      return items.map((ev) => ({ ev, key, day }));
    });
    const holidays = showHolidays
      ? days.flatMap((day) =>
          getHolidaysForDate(formatDateKey(day), region).map((h) => ({ h, day }))
        )
      : [];
    return (
      <section className="t-view t-view-in" aria-label="Tampilan Minggu" {...swipeWeek}>
        <div className="t-view-headrow">
          <div className="t-view-subtitle">
            {days[0].getDate()} {MONTH_SHORT[days[0].getMonth()]} – {days[6].getDate()}{' '}
            {MONTH_SHORT[days[6].getMonth()]} {days[6].getFullYear()}
          </div>
          {navButtons(7, 'Pekan')}
        </div>
        <div className="t-week-strip" role="tablist" aria-label="Hari dalam pekan">
          {days.map((day) => {
            const key = formatDateKey(day);
            const dayEvents = getEventsForDate(events, key);
            const dots = [...new Set(dayEvents.map((ev) => ev.category))].slice(0, 3);
            const isSel = key === selectedKey;
            const isToday = key === todayKey;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isSel}
                className={`t-week-day${isSel ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onSelectDate(day);
                }}
              >
                <small className={day.getDay() === 0 ? 'is-sunday' : undefined}>
                  {WEEKDAY_SHORT[lang][day.getDay()].slice(0, 3)}
                </small>
                <span className={`t-week-num${day.getDay() === 0 && !isSel ? ' is-sunday' : ''}`}>
                  {day.getDate()}
                </span>
                <span className="t-cell-dots" aria-hidden="true">
                  {dots.map((cat) => (
                    <span
                      key={cat}
                      className="t-marker-dot"
                      style={{ backgroundColor: EVENT_CATEGORY_META[cat].solid }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        {(holidays.length > 0 || allDay.length > 0) && (
          <div className="t-allday-row" aria-label="Acara seharian pekan ini">
            {holidays.map(({ h, day }) => (
              <span
                key={`${h.date}-${h.name}`}
                className="t-allday-chip"
                style={
                  h.type === 'national'
                    ? { backgroundColor: '#E05252', color: '#FFFFFF' }
                    : { backgroundColor: '#F2B63C', color: '#3A2A05' }
                }
              >
                {day.getDate()} {MONTH_SHORT[day.getMonth()]} · {h.name}
              </span>
            ))}
            {allDay.map(({ ev, key, day }) => (
              <button
                key={`${ev.id}-${key}`}
                type="button"
                className="t-allday-chip"
                style={{
                  backgroundColor: calendarMeta(ev.category).solid,
                  color: calendarMeta(ev.category).onSolid,
                }}
                onClick={() => onOpenEvent(ev, key)}
              >
                {day.getDate()} {MONTH_SHORT[day.getMonth()]} · {ev.title}
              </button>
            ))}
          </div>
        )}
        <Timeline
          days={days}
          events={events}
          todayKey={todayKey}
          selectedKey={selectedKey}
          onOpenEvent={onOpenEvent}
        />
      </section>
    );
  }

  if (kind === 'day') {
    const dayEvents = getEventsForDate(events, selectedKey);
    const allDay = dayEvents.filter((ev) => !ev.time);
    return (
      <section className="t-view t-view-in" aria-label="Tampilan Hari" {...swipeDay}>
        <div className="t-view-headrow">
          <div className="t-day-head">
            <span className="t-day-big">{selectedDate.getDate()}</span>
            <div className="t-day-headtext">
              <b>
                {WEEKDAY_FULL[lang][selectedDate.getDay()]} {summary.javanese.pasaran}
                {selectedKey === todayKey ? ' · Hari ini' : ''}
              </b>
              <span>
                {selectedDate.getDate()} {MONTH_NAMES[lang][selectedDate.getMonth()]}{' '}
                {selectedDate.getFullYear()} · {summary.hijri.day} {summary.hijri.monthName}{' '}
                {summary.hijri.year} H
              </span>
            </div>
          </div>
          {navButtons(1, 'Hari')}
        </div>
        <HolidayCards dateKey={selectedKey} region={region} show={showHolidays} />
        {allDay.map((ev, i) => (
          <EventCard key={ev.id} ev={ev} occurrenceDateKey={selectedKey} onEdit={onOpenEvent} index={i} />
        ))}
        <Timeline
          days={[selectedDate]}
          events={events}
          todayKey={todayKey}
          selectedKey={selectedKey}
          onOpenEvent={onOpenEvent}
          wide
        />
      </section>
    );
  }

  if (kind === 'schedule') {
    const groups = groupSchedule(events, todayKey);
    const tomorrowKey = formatDateKey(addDaysLocal(new Date(), 1));
    return (
      <section className="t-view t-view-in" aria-label="Tampilan Jadwal">
        {groups.length === 0 && (
          <div className="t-view-empty">
            <b>Belum ada jadwal mendatang</b>
            <span>Acara yang kamu buat akan muncul di sini, dikelompokkan per hari.</span>
          </div>
        )}
        {groups.map((group) => {
          const gSummary = getDaySummary(group.date, hijriMethod, hijriOffset, maghribRollover);
          const label =
            group.dateKey === todayKey
              ? `Hari ini · ${WEEKDAY_FULL[lang][group.date.getDay()]}, ${group.date.getDate()} ${MONTH_SHORT[group.date.getMonth()]}`
              : group.dateKey === tomorrowKey
                ? `Besok · ${WEEKDAY_FULL[lang][group.date.getDay()]}, ${group.date.getDate()} ${MONTH_SHORT[group.date.getMonth()]}`
                : `${WEEKDAY_FULL[lang][group.date.getDay()]}, ${group.date.getDate()} ${MONTH_SHORT[group.date.getMonth()]}`;
          return (
            <div key={group.dateKey} className="t-schedule-group">
              <div className="t-schedule-pill">
                {label} · {gSummary.javanese.weton}
              </div>
              <HolidayCards dateKey={group.dateKey} region={region} show={showHolidays} />
              {group.events.map((ev, i) => (
                <EventCard key={`${ev.id}-${group.dateKey}`} ev={ev} occurrenceDateKey={group.dateKey} onEdit={onOpenEvent} index={i} />
              ))}
            </div>
          );
        })}
      </section>
    );
  }

  const buckets = groupReminders(events, todayKey);
  const bucketMeta: { id: ReminderBucket; label: string }[] = [
    { id: 'overdue', label: 'Lewat' },
    { id: 'today', label: 'Hari ini' },
    { id: 'tomorrow', label: 'Besok' },
    { id: 'week', label: 'Minggu ini' },
  ];
  const total = bucketMeta.reduce((n, b) => n + buckets[b.id].length, 0);
  return (
    <section className="t-view t-view-in" aria-label="Tampilan Pengingat">
      <button type="button" className="t-reminder-add" onClick={onAddReminder}>
        <Plus size={19} strokeWidth={2.6} /> Tambah Pengingat
      </button>
      {total === 0 && (
        <div className="t-view-empty">
          <b>Tidak ada pengingat</b>
          <span>Pengingat pekan ini akan muncul di sini. Ketuk ring untuk menandai selesai.</span>
        </div>
      )}
      {bucketMeta.map(({ id, label }) =>
        buckets[id].length === 0 ? null : (
          <div key={id} className="t-schedule-group">
            <div className="t-schedule-pill">{label}</div>
            {buckets[id].map((occ, i) => (
              <div
                key={`${occ.event.id}-${occ.dateKey}`}
                className={`t-reminder-row t-view-in${occ.done ? ' is-done' : ''}`}
                style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
              >
                <button
                  type="button"
                  className="t-reminder-ring"
                  aria-pressed={occ.done}
                  aria-label={
                    occ.done
                      ? `Batalkan selesai: ${occ.event.title}`
                      : `Tandai selesai: ${occ.event.title}`
                  }
                  style={
                    occ.done
                      ? {
                          backgroundColor: EVENT_CATEGORY_META.reminder.solid,
                          color: EVENT_CATEGORY_META.reminder.onSolid,
                          boxShadow: 'none',
                        }
                      : {
                          boxShadow: `inset 0 0 0 2.5px ${EVENT_CATEGORY_META.reminder.solid}`,
                          color: 'transparent',
                        }
                  }
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onToggleReminder(occ.event, occ.dateKey);
                  }}
                >
                  <Check size={15} strokeWidth={3.4} />
                </button>
                <button
                  type="button"
                  className="t-reminder-main"
                  onClick={() => onOpenEvent(occ.event, occ.dateKey)}
                >
                  <b>
                    {occ.event.emoji ? `${occ.event.emoji} ` : ''}
                    {occ.event.title}
                  </b>
                  <small>
                    {WEEKDAY_SHORT[lang][occ.date.getDay()]}, {occ.date.getDate()}{' '}
                    {MONTH_SHORT[occ.date.getMonth()]}
                    {occ.event.time ? ` · ${fmtTime(occ.event.time)}` : ' · Seharian'}
                    {occ.event.location ? ` · ${occ.event.location}` : ''}
                  </small>
                </button>
              </div>
            ))}
          </div>
        )
      )}
      <p className="t-view-note">
        Ring menandai selesai dan tersimpan di perangkat. Notifikasi pengingat belum bunyi — tahap
        berikutnya.
      </p>
    </section>
  );
};
