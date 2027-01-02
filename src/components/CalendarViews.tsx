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
  buildYearSchedule,
  getIslamicNotesForDate,
  groupReminders,
  layoutTimedEvents,
  weekDates,
  type ReminderBucket,
} from '../lib/views';
import { EventAccentIcon } from './EventAccentIcon';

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

const HOUR_PX = 54;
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
        <EventAccentIcon value={ev.emoji} size={13} />
        {ev.title}
      </b>
      {sub && <span>{sub}</span>}
    </button>
  );
};

const HolidayCards: React.FC<{
  dateKey: string;
  date: Date;
  region: HolidayRegion;
  show: boolean;
  onSelectDate?: (date: Date) => void;
}> = ({ dateKey, date, region, show, onSelectDate }) => {
  if (!show) return null;
  const list = getHolidaysForDate(dateKey, region);
  return (
    <>
      {list.map((h) => {
        const isNat = h.type === 'national';
        return (
          <button
            key={`${h.date}-${h.name}`}
            type="button"
            className={`t-event-card t-view-in t-sched-special ${isNat ? 'is-national' : 'is-cuti'}`}
            onClick={() => onSelectDate?.(date)}
          >
            <small className="t-sched-special-meta">
              <span className={`t-sched-dot ${isNat ? 'is-national' : 'is-cuti'}`} aria-hidden="true" />
              {isNat ? 'Libur Nasional' : 'Cuti Bersama'}
            </small>
            <b>{h.name}</b>
            {h.note && <span>{h.note}</span>}
          </button>
        );
      })}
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
    <div className="t-timeline-wrap">
      <div className="t-timeline-fade is-top" aria-hidden="true" />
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
                        className={`t-timeline-block${wide ? ' is-wide' : ' is-narrow'}`}
                        style={{
                          top: (block.startMin / 60) * HOUR_PX + 1,
                          height: Math.max(28, ((block.endMin - block.startMin) / 60) * HOUR_PX - 3),
                          left: `calc(${block.lane * width}% + 1px)`,
                          width: `calc(${width}% - 2px)`,
                          backgroundColor: meta.solid,
                          color: meta.onSolid,
                        }}
                        onClick={() => onOpenEvent(block.event, key)}
                        aria-label={`${block.event.title} ${fmtTime(block.event.time)}`}
                      >
                        <b>
                          <EventAccentIcon value={block.event.emoji} size={11} />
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
      <div className="t-timeline-fade is-bottom" aria-hidden="true" />
    </div>
  );
};

interface ScheduleYearViewProps {
  year: number;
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
}

const ScheduleYearView: React.FC<ScheduleYearViewProps> = ({
  year,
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
}) => {
  const tomorrowKey = formatDateKey(addDaysLocal(new Date(), 1));
  const groups = useMemo(
    () =>
      buildYearSchedule(year, events, {
        region,
        showHolidays,
        showIslamicNotes: true,
        hijriMethod,
        hijriOffset,
        maghribRollover,
      }),
    [year, events, region, showHolidays, hijriMethod, hijriOffset, maghribRollover]
  );

  const containerRef = useRef<HTMLElement>(null);
  const floatPillTextRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number | null>(null);

  const formatFloatLabel = (date: Date) =>
    `${WEEKDAY_SHORT[lang][date.getDay()].slice(0, 3)}, ${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;

  const defaultFloatLabel = useMemo(() => {
    const todayHit = groups.find((g) => g.dateKey >= todayKey);
    const seed = todayHit?.date ?? groups[0]?.date ?? new Date(year, 0, 1);
    return formatFloatLabel(seed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, todayKey, year, lang]);

  // Direct DOM text mutation throttled by rAF so scrolling causes zero React re-renders.
  useEffect(() => {
    const el = floatPillTextRef.current;
    if (el) el.textContent = defaultFloatLabel;

    const updateActiveDate = () => {
      rafRef.current = null;
      const root = containerRef.current;
      const pill = floatPillTextRef.current;
      if (!root || !pill) return;
      const nodes = root.querySelectorAll<HTMLElement>('[data-sched-label]');
      if (nodes.length === 0) return;

      const threshold = 112;
      let activeLabel = nodes[0].dataset.schedLabel ?? defaultFloatLabel;
      for (let i = 0; i < nodes.length; i++) {
        const rect = nodes[i].getBoundingClientRect();
        if (rect.top <= threshold) {
          activeLabel = nodes[i].dataset.schedLabel ?? activeLabel;
        } else {
          break;
        }
      }
      if (pill.textContent !== activeLabel) {
        pill.textContent = activeLabel;
      }
    };

    const onScroll = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(updateActiveDate);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateActiveDate();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [defaultFloatLabel]);

  const jumpYear = (delta: number) => {
    triggerHaptic('tick', hapticsEnabled);
    onSelectDate(new Date(year + delta, 0, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section ref={containerRef} className="t-view t-view-in t-schedule-year" aria-label={`Jadwal tahun ${year}`}>
      {/* Sticky Floating Dynamic Date Pill (solid theme surface, Good Shadow, no blur) */}
      <div className="t-schedule-float-wrap" aria-live="off">
        <div className="t-schedule-float-pill">
          <span ref={floatPillTextRef} className="tabular-nums">
            {defaultFloatLabel}
          </span>
        </div>
      </div>

      {/* Top year jump bar */}
      <div className="t-schedule-year-bar">
        <button type="button" className="t-schedule-year-btn" onClick={() => jumpYear(-1)}>
          <ChevronLeft size={16} />
          <span className="tabular-nums">{year - 1}</span>
        </button>
        <div className="t-schedule-year-meta">
          <b className="tabular-nums">Jadwal {year}</b>
          <span>1 Jan – 31 Des · {groups.length} hari</span>
        </div>
        <button type="button" className="t-schedule-year-btn" onClick={() => jumpYear(1)}>
          <span className="tabular-nums">{year + 1}</span>
          <ChevronRight size={16} />
        </button>
      </div>

      {groups.length === 0 && (
        <div className="t-view-empty">
          <b>Belum ada jadwal di {year}</b>
          <span>Libur, catatan penting Islam, dan acara yang kamu buat akan tampil di sini.</span>
        </div>
      )}

      {groups.map((group) => {
        const gSummary = getDaySummary(group.date, hijriMethod, hijriOffset, maghribRollover);
        const shortLabel = formatFloatLabel(group.date);
        const label =
          group.dateKey === todayKey
            ? `Hari ini · ${WEEKDAY_FULL[lang][group.date.getDay()]}, ${group.date.getDate()} ${MONTH_SHORT[group.date.getMonth()]}`
            : group.dateKey === tomorrowKey
              ? `Besok · ${WEEKDAY_FULL[lang][group.date.getDay()]}, ${group.date.getDate()} ${MONTH_SHORT[group.date.getMonth()]}`
              : `${WEEKDAY_FULL[lang][group.date.getDay()]}, ${group.date.getDate()} ${MONTH_SHORT[group.date.getMonth()]}`;

        return (
          <div
            key={group.dateKey}
            className="t-schedule-group"
            data-sched-label={shortLabel}
          >
            <button
              type="button"
              className={`t-schedule-pill t-schedule-pill-btn${group.dateKey === todayKey ? ' is-today' : ''}`}
              onClick={() => onSelectDate(group.date)}
            >
              {label} · {gSummary.javanese.weton}
            </button>

            {group.holidays.map((h) => {
              const isNat = h.type === 'national';
              return (
                <button
                  key={`${h.date}-${h.name}`}
                  type="button"
                  className={`t-event-card t-sched-special ${isNat ? 'is-national' : 'is-cuti'}`}
                  onClick={() => onSelectDate(group.date)}
                >
                  <small className="t-sched-special-meta">
                    <span className={`t-sched-dot ${isNat ? 'is-national' : 'is-cuti'}`} aria-hidden="true" />
                    {isNat ? 'Libur Nasional' : 'Cuti Bersama'}
                  </small>
                  <b>{h.name}</b>
                  {h.note && <span>{h.note}</span>}
                </button>
              );
            })}

            {group.islamicNotes.map((note, idx) => (
              <button
                key={`${group.dateKey}-islam-${idx}`}
                type="button"
                className="t-event-card t-sched-special is-islam"
                onClick={() => onSelectDate(group.date)}
              >
                <small className="t-sched-special-meta">
                  <span className="t-sched-dot is-islam" aria-hidden="true" />
                  Catatan Islam · {note.tag}
                </small>
                <b>{note.label}</b>
              </button>
            ))}

            {group.events.map((ev, i) => (
              <EventCard
                key={`${ev.id}-${group.dateKey}`}
                ev={ev}
                occurrenceDateKey={group.dateKey}
                onEdit={onOpenEvent}
                index={i}
              />
            ))}
          </div>
        );
      })}

      {/* Bottom year jump bar */}
      <div className="t-schedule-year-bar is-bottom">
        <button type="button" className="t-schedule-year-btn" onClick={() => jumpYear(-1)}>
          <ChevronLeft size={16} />
          <span className="tabular-nums">Tahun {year - 1}</span>
        </button>
        <button type="button" className="t-schedule-year-btn" onClick={() => jumpYear(1)}>
          <span className="tabular-nums">Tahun {year + 1}</span>
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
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
        <ChevronLeft size={20} />
      </button>
      <button type="button" aria-label={`${label} berikutnya`} onClick={() => move(delta)}>
        <ChevronRight size={20} />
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
          <div className="t-view-subtitle tabular-nums">
            {days[0].getDate()} {MONTH_SHORT[days[0].getMonth()]} – {days[6].getDate()}{' '}
            {MONTH_SHORT[days[6].getMonth()]} {days[6].getFullYear()}
          </div>
          {navButtons(7, 'Pekan')}
        </div>
        <div className="t-week-strip" role="tablist" aria-label="Hari dalam pekan">
          {days.map((day) => {
            const key = formatDateKey(day);
            const dayEvents = getEventsForDate(events, key);
            const dayHolidays = showHolidays ? getHolidaysForDate(key, region) : [];
            const dots = [
              ...(dayHolidays.some((h) => h.type === 'national') ? ['#E05252'] : []),
              ...(dayHolidays.some((h) => h.type === 'cuti') ? ['#F2B63C'] : []),
              ...[...new Set(dayEvents.map((ev) => EVENT_CATEGORY_META[ev.category].solid))],
            ].slice(0, 3);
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
                <span className={`t-week-num tabular-nums${day.getDay() === 0 && !isSel ? ' is-sunday' : ''}`}>
                  {day.getDate()}
                </span>
                <span className="t-cell-dots" aria-hidden="true">
                  {dots.map((color, di) => (
                    <span
                      key={`${key}-dot-${di}`}
                      className="t-marker-dot"
                      style={{ backgroundColor: color }}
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
              <button
                key={`${h.date}-${h.name}`}
                type="button"
                className={`t-allday-chip ${h.type === 'national' ? 'is-national' : 'is-cuti'}`}
                onClick={() => onSelectDate(day)}
              >
                <span
                  className={`t-sched-dot ${h.type === 'national' ? 'is-national' : 'is-cuti'}`}
                  aria-hidden="true"
                />
                {day.getDate()} {MONTH_SHORT[day.getMonth()]} · {h.name}
              </button>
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
    const islamicNotes = getIslamicNotesForDate(
      selectedDate,
      hijriMethod,
      hijriOffset,
      maghribRollover
    );
    return (
      <section className="t-view t-view-in" aria-label="Tampilan Hari" {...swipeDay}>
        <div className="t-day-head-card">
          <div className="t-day-head-main">
            <span className="t-day-big tabular-nums">{selectedDate.getDate()}</span>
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
              <div className="t-day-meta-chips">
                <span className="t-day-chip">
                  Shio {summary.shio} · Neptu {summary.javanese.neptuTotal}
                </span>
              </div>
            </div>
          </div>
          {navButtons(1, 'Hari')}
        </div>

        <div className="t-day-extras">
          <HolidayCards
            dateKey={selectedKey}
            date={selectedDate}
            region={region}
            show={showHolidays}
            onSelectDate={onSelectDate}
          />
          {islamicNotes.map((note, idx) => (
            <div key={`day-islam-${idx}`} className="t-event-card is-static t-sched-special is-islam">
              <small className="t-sched-special-meta">
                <span className="t-sched-dot is-islam" aria-hidden="true" />
                Catatan Islam · {note.tag}
              </small>
              <b>{note.label}</b>
            </div>
          ))}
          {allDay.map((ev, i) => (
            <EventCard
              key={ev.id}
              ev={ev}
              occurrenceDateKey={selectedKey}
              onEdit={onOpenEvent}
              index={i}
            />
          ))}
        </div>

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
    return (
      <ScheduleYearView
        year={selectedDate.getFullYear()}
        selectedDate={selectedDate}
        todayKey={todayKey}
        events={events}
        lang={lang}
        region={region}
        showHolidays={showHolidays}
        hijriMethod={hijriMethod}
        hijriOffset={hijriOffset}
        maghribRollover={maghribRollover}
        hapticsEnabled={hapticsEnabled}
        onSelectDate={onSelectDate}
        onOpenEvent={onOpenEvent}
      />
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
                    <EventAccentIcon value={occ.event.emoji} size={13} />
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
