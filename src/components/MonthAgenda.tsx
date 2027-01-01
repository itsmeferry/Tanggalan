import React, { useState } from 'react';
import { Calendar as CalendarIcon, Plus, Smile } from 'lucide-react';
import { MONTH_NAMES, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import type { HolidayItem } from '../data/holidays';
import type { DaySummary } from '../lib/calendarMath';
import { EVENT_CATEGORY_META, type CalendarEvent } from '../lib/events';
import { triggerHaptic } from '../lib/haptics';

interface MonthAgendaProps {
  selectedDate: Date;
  summary: DaySummary;
  events: CalendarEvent[];
  holidays: HolidayItem[];
  lang: LangCode;
  hapticsEnabled: boolean;
  onEditEvent: (ev: CalendarEvent) => void;
  onQuickAdd: (text: string) => void;
  onOpenEditor: () => void;
}

const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

/**
 * Agenda under the month grid plus the bottom quick-add pill and the
 * separate circular + button. All-day entries (holidays and the Hijri /
 * pasaran day card) render as tinted full-width cards; timed events as
 * rows with the time on the left and a category-coloured vertical bar.
 */
export const MonthAgenda: React.FC<MonthAgendaProps> = ({
  selectedDate,
  summary,
  events,
  holidays,
  lang,
  hapticsEnabled,
  onEditEvent,
  onQuickAdd,
  onOpenEditor,
}) => {
  const [draft, setDraft] = useState('');
  const dayShort = WEEKDAY_SHORT[lang][selectedDate.getDay()].toUpperCase();
  const monthShort =
    lang === 'en'
      ? MONTH_NAMES.en[selectedDate.getMonth()].slice(0, 3)
      : MONTH_SHORT_ID[selectedDate.getMonth()];
  const placeholder = `Tmbh acr pd ${selectedDate.getDate()} ${monthShort}`;

  const allDayEvents = events.filter((ev) => !ev.time);
  const timedEvents = events.filter((ev) => ev.time);
  const isEmpty = holidays.length === 0 && allDayEvents.length === 0 && timedEvents.length === 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    triggerHaptic('confirm', hapticsEnabled);
    onQuickAdd(text);
    setDraft('');
  };

  return (
    <section className="t-agenda" aria-label="Agenda hari terpilih">
      <div className="t-agenda-head">
        <h2 className="t-agenda-date">
          {selectedDate.getDate()} <small>{dayShort}</small>
        </h2>
        <span className="t-agenda-sticker" aria-hidden="true">
          <Smile size={24} />
        </span>
      </div>

      {holidays.map((h) => (
        <div
          key={`${h.date}-${h.name}`}
          className="t-allday-card"
          style={{
            backgroundColor: h.type === 'national' ? 'var(--t-holiday-chip)' : 'var(--t-cuti-chip)',
            color: 'var(--t-on-surface)',
          }}
        >
          <span className="t-allday-title">
            <CalendarIcon size={17} aria-hidden="true" /> {h.name}
          </span>
          <small>{h.type === 'national' ? 'Semua hari · Libur Nasional' : 'Semua hari · Cuti Bersama'}</small>
        </div>
      ))}

      <div
        className="t-allday-card"
        style={{ backgroundColor: 'var(--t-primary-container)', color: 'var(--t-on-surface)' }}
      >
        <span className="t-allday-title">
          <CalendarIcon size={17} aria-hidden="true" /> {summary.hijri.day}{' '}
          {summary.hijri.monthName} {summary.hijri.year} H
        </span>
        <small>Semua hari · {summary.javanese.weton}</small>
      </div>

      {allDayEvents.map((ev) => {
        const meta = EVENT_CATEGORY_META[ev.category];
        return (
          <button
            key={ev.id}
            type="button"
            className="t-allday-card t-allday-button"
            style={{ backgroundColor: meta.bg, color: 'var(--t-on-surface)' }}
            onClick={() => onEditEvent(ev)}
          >
            <span className="t-allday-title">
              <CalendarIcon size={17} aria-hidden="true" /> {ev.emoji ? `${ev.emoji} ` : ''}
              {ev.title}
            </span>
            <small>Semua hari · {meta.label}</small>
          </button>
        );
      })}

      {timedEvents.map((ev) => {
        const meta = EVENT_CATEGORY_META[ev.category];
        return (
          <button
            key={ev.id}
            type="button"
            className="t-agenda-row"
            onClick={() => onEditEvent(ev)}
          >
            <time>{(ev.time ?? '').replace(':', '.')}</time>
            <span className="t-agenda-bar" style={{ backgroundColor: meta.color }} aria-hidden="true" />
            <span className="t-agenda-row-main">
              <b>
                {ev.emoji ? `${ev.emoji} ` : ''}
                {ev.title}
              </b>
              <small>
                {(ev.time ?? '').replace(':', '.')} · {meta.label}
                {ev.repeat !== 'none' ? ' · berulang' : ''}
              </small>
            </span>
          </button>
        );
      })}

      {isEmpty && (
        <p className="t-agenda-empty">
          Tidak ada acara hari ini. Ketik di bawah atau ketuk + untuk menambah.
        </p>
      )}

      <form className="t-addbar" onSubmit={submit}>
        <input
          className="t-addbar-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          aria-label="Tambah acara cepat"
          enterKeyHint="done"
        />
        <button
          type="button"
          className="t-addbar-plus"
          aria-label="Tambah acara lengkap"
          onClick={() => {
            triggerHaptic('tick', hapticsEnabled);
            onOpenEditor();
          }}
        >
          <Plus size={28} strokeWidth={2.4} />
        </button>
      </form>
    </section>
  );
};
