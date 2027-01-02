import React from 'react';
import { WEEKDAY_FULL, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { formatDateKey, type HolidayItem } from '../data/holidays';
import type { DaySummary } from '../lib/calendarMath';
import { calendarMeta, eventColor, type CalendarEvent } from '../lib/events';
import { StickerIcon } from './StickerPicker';
import { EventAccentIcon } from './EventAccentIcon';

interface MonthAgendaProps {
  selectedDate: Date;
  summary: DaySummary;
  events: CalendarEvent[];
  holidays: HolidayItem[];
  lang: LangCode;
  isToday: boolean;
  /** MELAR (-0.55) cell melar menetap, 0 bulan penuh, 1 seminggu. */
  collapse: number;
  onOpenEvent: (ev: CalendarEvent, occurrenceDateKey?: string) => void;
}

const fmtTime = (t?: string) => (t ?? '').replace(':', '.');

/** Normalize overly bright legacy event colors so #FFFFFF card text stays sharp (TGL-036). */
function safeSolidBg(hex: string): string {
  const lower = hex.toLowerCase();
  if (lower === '#f2b63c') return '#C88A00';
  if (lower === '#39c98e') return '#0E966C';
  if (lower === '#35b6e8') return '#0E84B8';
  if (lower === '#f0568c') return '#D93B77';
  if (lower === '#9b6df5') return '#7850D9';
  if (lower === '#f5824f') return '#D1562A';
  return hex;
}

/**
 * Clean timeline agenda sheet (TGL-036):
 * - Tonal squircle date badge (e.g. 1 JUM)
 * - No duplicate holiday red cards (shown cleanly in Libur & Cuti Bersama card below)
 * - No duplicate task ring list
 * - Minimalist 3-column [jam] [rail] [card] timeline with dot centered on every card
 * - Dynamic card height + uniform crisp #FFFFFF text
 */
const MonthAgendaInner: React.FC<MonthAgendaProps> = ({
  selectedDate,
  summary,
  events,
  holidays,
  lang,
  isToday,
  collapse,
  onOpenEvent,
}) => {
  const dayShort = WEEKDAY_SHORT[lang][selectedDate.getDay()].toUpperCase();
  const dayFull = WEEKDAY_FULL[lang][selectedDate.getDay()];
  const cards = events.filter((ev) => ev.category !== 'reminder');
  const allDayCards = cards.filter((ev) => !ev.time);
  const timedCards = cards.filter((ev) => ev.time);
  const timelineItems = [...allDayCards, ...timedCards];
  const isEmpty = timelineItems.length === 0 && holidays.length === 0;

  const headTitle = isToday
    ? `Hari ini · ${summary.javanese.weton}`
    : `${dayFull} · ${summary.javanese.pasaran}`;
  const headSub = `${summary.hijri.day} ${summary.hijri.monthName} ${summary.hijri.year} H · ${timelineItems.length} acara`;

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

      {timelineItems.length > 0 && (
        <div className="t-tl-list" role="list">
          {timelineItems.map((ev) => {
            const meta = calendarMeta(ev.category);
            const bg = safeSolidBg(eventColor(ev));
            const timeShort = ev.time ? fmtTime(ev.time) : 'Hari';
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
              <div key={ev.id} className="t-tl-row" role="listitem">
                <span className="t-tl-time">{timeShort}</span>
                <span className="t-tl-rail" aria-hidden="true">
                  <span className="t-tl-dot" style={{ backgroundColor: bg }} />
                </span>
                <button
                  type="button"
                  className="t-event-card t-tl-card"
                  style={{ backgroundColor: bg, color: '#FFFFFF' }}
                  onClick={() => onOpenEvent(ev, formatDateKey(selectedDate))}
                >
                  <small>
                    {timeLabel}
                    {ev.repeat !== 'none' ? ' · berulang' : ''}
                  </small>
                  <b className="t-tl-card-title">
                    {ev.stickerId && (
                      <StickerIcon
                        stickerId={ev.stickerId}
                        size={16}
                        badge={false}
                        monoColor="#FFFFFF"
                      />
                    )}
                    <span>
                      <EventAccentIcon value={ev.emoji} size={14} />
                      {ev.title}
                    </span>
                  </b>
                  {sub && <span>{sub}</span>}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {isEmpty && (
        <p className="t-agenda-empty">
          Tidak ada acara hari ini. Ketuk tombol + untuk menambah acara.
        </p>
      )}
    </section>
  );
};

export const MonthAgenda = React.memo(MonthAgendaInner);
