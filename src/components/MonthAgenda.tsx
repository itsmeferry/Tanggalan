import React, { useEffect, useRef } from 'react';
import { WEEKDAY_FULL, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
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
  isToday: boolean;
  /** Current month-grid collapse (0 full, 1 one week). */
  collapse: number;
  onCollapseChange: (collapse: number, dragging: boolean) => void;
  onEditEvent: (ev: CalendarEvent) => void;
}

const fmtTime = (t?: string) => (t ?? '').replace(':', '.');

/**
 * Agenda sheet under the month card. Dragging the handle or the agenda
 * head up raises the sheet and collapses the month grid to the selected
 * week; dragging down expands it again. The drag snaps open/closed.
 * Timed and all-day events render as solid coloured cards; reminder
 * events render as task rows with a coloured ring.
 */
export const MonthAgenda: React.FC<MonthAgendaProps> = ({
  selectedDate,
  summary,
  events,
  holidays,
  lang,
  hapticsEnabled,
  isToday,
  collapse,
  onCollapseChange,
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

  // Drag 1:1 dengan jari: grid menyusut 250px (5 baris x 50px), jadi
  // collapse berubah persis sejauh gerakan jari. Lepas = spring momentum.
  const COLLAPSE_PX = 250;
  const dragRef = useRef<{
    startY: number;
    startCollapse: number;
    samples: { t: number; collapse: number }[];
    raf: number | null;
    pending: number | null;
  } | null>(null);
  const springRef = useRef<number | null>(null);
  const collapseRef = useRef(collapse);
  collapseRef.current = collapse;

  useEffect(
    () => () => {
      if (springRef.current !== null) cancelAnimationFrame(springRef.current);
      if (dragRef.current?.raf) cancelAnimationFrame(dragRef.current.raf);
    },
    []
  );

  const springTo = (target: number, velocity: number) => {
    if (springRef.current !== null) cancelAnimationFrame(springRef.current);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onCollapseChange(target, false);
      return;
    }
    let value = collapseRef.current;
    let vel = velocity; // collapse per detik
    let last = performance.now();
    onCollapseChange(value, true);
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      // Spring lembut sedikit under-damped: meluncur, tidak snap kasar.
      const stiffness = 170;
      const damping = 24;
      const accel = stiffness * (target - value) - damping * vel;
      vel += accel * dt;
      value += vel * dt;
      if (Math.abs(target - value) < 0.001 && Math.abs(vel) < 0.01) {
        springRef.current = null;
        onCollapseChange(target, false);
        return;
      }
      onCollapseChange(Math.max(-0.04, Math.min(1.04, value)), true);
      springRef.current = requestAnimationFrame(step);
    };
    springRef.current = requestAnimationFrame(step);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (springRef.current !== null) cancelAnimationFrame(springRef.current);
    dragRef.current = {
      startY: e.clientY,
      startCollapse: collapseRef.current,
      samples: [{ t: performance.now(), collapse: collapseRef.current }],
      raf: null,
      pending: null,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onCollapseChange(collapseRef.current, true);
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const raw = drag.startCollapse + (drag.startY - e.clientY) / COLLAPSE_PX;
    // Rubber-band halus di ujung, bukan berhenti mendadak.
    const next =
      raw < 0 ? raw * 0.32 : raw > 1 ? 1 + (raw - 1) * 0.32 : raw;
    drag.pending = next;
    drag.samples.push({ t: performance.now(), collapse: next });
    if (drag.samples.length > 6) drag.samples.shift();
    if (drag.raf === null) {
      drag.raf = requestAnimationFrame(() => {
        drag.raf = null;
        if (drag.pending !== null) onCollapseChange(drag.pending, true);
      });
    }
  };
  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.raf !== null) cancelAnimationFrame(drag.raf);
    const now = performance.now();
    const recent = drag.samples.filter((s) => now - s.t < 110);
    let velocity = 0;
    if (recent.length >= 2) {
      const first = recent[0];
      const lastS = recent[recent.length - 1];
      const dt = (lastS.t - first.t) / 1000;
      if (dt > 0.01) velocity = (lastS.collapse - first.collapse) / dt;
    }
    velocity = Math.max(-4, Math.min(4, velocity));
    const projected = collapseRef.current + velocity * 0.16;
    const target = projected > 0.5 ? 1 : 0;
    if (target !== drag.startCollapse) triggerHaptic('tick', hapticsEnabled);
    springTo(target, velocity);
  };
  const dragHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
  };

  const renderCard = (ev: CalendarEvent) => {
    const meta = EVENT_CATEGORY_META[ev.category];
    const timeLabel = ev.time
      ? ev.endTime
        ? `${fmtTime(ev.time)} – ${fmtTime(ev.endTime)}`
        : fmtTime(ev.time)
      : 'Seharian';
    const sub = [ev.location, ev.notes, meta.label].filter(Boolean).join(' · ');
    return (
      <button
        key={ev.id}
        type="button"
        className="t-event-card"
        style={{ backgroundColor: meta.solid, color: meta.onSolid }}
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
        className="t-agenda-handle"
        role="slider"
        aria-label="Tarik untuk menyusutkan atau membuka kalender"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(collapse * 100)}
        {...dragHandlers}
      />
      <div
        className="t-agenda-fader"
        aria-hidden="true"
        style={{ opacity: 0.25 + Math.max(0, Math.min(1, collapse)) * 0.75 }}
      />
      <div className="t-agenda-head" {...dragHandlers}>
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
            style={{ borderColor: EVENT_CATEGORY_META[ev.category].solid }}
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
