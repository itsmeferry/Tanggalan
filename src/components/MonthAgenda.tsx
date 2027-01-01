import React from 'react';
import { WEEKDAY_FULL, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import type { HolidayItem } from '../data/holidays';
import type { DaySummary } from '../lib/calendarMath';
import { calendarMeta, eventColor, eventOnColor, type CalendarEvent } from '../lib/events';

interface MonthAgendaProps {
  selectedDate: Date;
  summary: DaySummary;
  events: CalendarEvent[];
  holidays: HolidayItem[];
  lang: LangCode;
  isToday: boolean;
  /** MELAR (-0.55) cell melar menetap, 0 bulan penuh, 1 seminggu. */
  collapse: number;
  onEditEvent: (ev: CalendarEvent) => void;
}

const fmtTime = (t?: string) => (t ?? '').replace(':', '.');

/**
 * Agenda sheet under the month card. Vertical swipe is handled uniformly
 * by the parent .t-agenda-zone wrapper (agenda + holidays + Islamic notes).
 */
export const MonthAgenda: React.FC<MonthAgendaProps> = ({
  selectedDate,
  summary,
  events,
  holidays,
  lang,
  isToday,
  collapse,
  onEditEvent,
}) => {
  const dayShort = WEEKDAY_SHORT[lang][selectedDate.getDay()].toUpperCase();
  const dayFull = WEEKDAY_FULL[lang][selectedDate.getDay()];
  const tasks = events.filter((ev) => ev.category === 'reminder');
  const cards = events.filter((ev) => ev.category !== 'reminder');
  const timedCards = cards.filter((ev) => ev.time);
  const allDayCards = cards.filter((ev) => !ev.time);
  const isEmpty = holidays.length === 0 && events.length === 0;
  const headTitle = isToday
    ? `Hari ini · ${summary.javanese.weton}`
    : `${dayFull} ${summary.javanese.pasaran}`;
  const counts: string[] = [];
  if (cards.length > 0) counts.push(`${cards.length} acara`);
  if (tasks.length > 0) counts.push(`${tasks.length} tugas`);
  const headSub = `${summary.hijri.day} ${summary.hijri.monthName} ${summary.hijri.year} H${
    counts.length > 0 ? ` · ${counts.join(', ')}` : ''
  }`;

  const renderCard = (ev: CalendarEvent) => {
    const meta = calendarMeta(ev.category);
    const timeLabel = ev.time
      ? ev.endTime
        ? `${fmtTime(ev.time)} – ${fmtTime(ev.endTime)}`
        : fmtTime(ev.time)
      : 'Seharian';
    const extras = [
      ev.conferenceUrl ? 'Konferensi video' : null,
      ev.invitees && ev.invitees.length > 0 ? `${ev.invitees.length} undangan` : null,
      ev.attachments && ev.attachments.length > 0 ? `${ev.attachments.length} lampiran` : null,
    ].filter(Boolean);
    const sub = [ev.location, ev.notes, meta.label, ...extras].filter(Boolean).join(' · ');
    return (
      <button
        key={ev.id}
        type="button"
        className="t-event-card"
        style={{ backgroundColor: eventColor(ev), color: eventOnColor(ev) }}
        onClick={() => onEditEvent(ev)}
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

  return (
    <section className="t-agenda" aria-label="Agenda hari terpilih">
      <div
        className="t-agenda-fader"
        aria-hidden="true"
        style={{ opacity: 0.25 + Math.max(0, Math.min(1, collapse)) * 0.75 }}
      />
      <div className="t-agenda-head">
        <div className="t-agenda-bigdate">
          <span className="t-agenda-big">{selectedDate.getDate()}</span>
          <span className="t-agenda-dayshort">{dayShort}</span>
        </div>
        <div className="t-agenda-headtext">
          <b>{headTitle}</b>
          <span>{headSub}</span>
          {summary.hijri.fastingTags.length > 0 && (
            <span className="t-agenda-fasting">{summary.hijri.fastingTags.join(' · ')}</span>
          )}
        </div>
      </div>

      {holidays.map((h) => (
        <div
          key={`${h.date}-${h.name}`}
          className="t-event-card is-static"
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

      {allDayCards.map(renderCard)}

      {timedCards.map((ev) => (
        <React.Fragment key={ev.id}>
          <div className="t-agenda-time">{fmtTime(ev.time)}</div>
          {renderCard(ev)}
        </React.Fragment>
      ))}

      {tasks.length > 0 && <div className="t-agenda-time">Tugas</div>}
      {tasks.map((ev) => (
        <button
          key={ev.id}
          type="button"
          className="t-task-row"
          onClick={() => onEditEvent(ev)}
        >
          <span
            className="t-task-ring"
            style={{ borderColor: eventColor(ev) }}
            aria-hidden="true"
          />
          <span className="t-task-main">
            {ev.emoji ? `${ev.emoji} ` : ''}
            {ev.title}
            {ev.time && <small>{fmtTime(ev.time)}</small>}
          </span>
        </button>
      ))}

      {isEmpty && (
        <p className="t-agenda-empty">
          Tidak ada acara hari ini. Ketuk tombol + untuk menambah acara.
        </p>
      )}
    </section>
  );
};
