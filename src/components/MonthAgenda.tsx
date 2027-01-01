import React, { useEffect, useRef } from 'react';
import { WEEKDAY_FULL, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import type { HolidayItem } from '../data/holidays';
import type { DaySummary } from '../lib/calendarMath';
import { calendarMeta, eventColor, eventOnColor, type CalendarEvent } from '../lib/events';
import {
  COLLAPSE_PX,
  rubberBandCollapse,
  settleCollapseTarget,
} from '../lib/collapse';
import { triggerHaptic } from '../lib/haptics';

interface MonthAgendaProps {
  selectedDate: Date;
  summary: DaySummary;
  events: CalendarEvent[];
  holidays: HolidayItem[];
  lang: LangCode;
  hapticsEnabled: boolean;
  isToday: boolean;
  /** MELAR (-0.55) cell melar menetap, 0 bulan penuh, 1 seminggu. */
  collapse: number;
  onCollapseChange: (collapse: number, dragging: boolean) => void;
  onSpringCollapse: (target: number, velocityPerSec?: number) => void;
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
  onSpringCollapse,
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

  // Full-area swipe di seluruh .t-agenda dengan axis-lock halus & tap-safe:
  // tarik atas menciut ke 1 minggu (atau lanjut scroll jika sudah collapsed),
  // tarik bawah melar (atau scroll balik ke atas jika halaman sedang di-scroll).
  // Drag kanan dari tepi kiri dilepas ke AppDrawer.
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastY: number;
    startCollapse: number;
    inDrawerEdge: boolean;
    mode: 'collapse' | 'scroll' | null;
    samples: { t: number; collapse: number }[];
    raf: number | null;
    pending: number | null;
  } | null>(null);
  const movedRef = useRef(false);
  const collapseRef = useRef(collapse);
  collapseRef.current = collapse;

  useEffect(
    () => () => {
      if (dragRef.current?.raf) cancelAnimationFrame(dragRef.current.raf);
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    movedRef.current = false;
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      startCollapse: collapseRef.current,
      inDrawerEdge: e.clientX <= 92,
      mode: null,
      samples: [{ t: performance.now(), collapse: collapseRef.current }],
      raf: null,
      pending: null,
    };
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.mode) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        // Yield horizontal gestures (especially rightward edge swipe for AppDrawer)
        dragRef.current = null;
        return;
      }
      if (drag.inDrawerEdge && dx > 12) {
        dragRef.current = null;
        return;
      }
      movedRef.current = true;
      const shouldScroll =
        (dy > 0 && window.scrollY > 2) ||
        (dy < 0 && collapseRef.current >= 0.99);
      drag.mode = shouldScroll ? 'scroll' : 'collapse';
      drag.lastY = e.clientY;
      try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer sintetis */ }
      if (drag.mode === 'collapse') {
        onCollapseChange(collapseRef.current, true);
      }
    }
    if (drag.mode === 'scroll') {
      const step = drag.lastY - e.clientY;
      drag.lastY = e.clientY;
      window.scrollBy(0, step);
      return;
    }
    const raw = drag.startCollapse + (drag.startY - e.clientY) / COLLAPSE_PX;
    const next = rubberBandCollapse(raw);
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
  const handlePointerUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.id) return;
    dragRef.current = null;
    if (drag.raf !== null) cancelAnimationFrame(drag.raf);
    if (drag.mode === 'collapse') {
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
      const current = drag.pending ?? collapseRef.current;
      if (drag.pending !== null) onCollapseChange(drag.pending, true);
      const target = settleCollapseTarget(current, velocity);
      if (target !== drag.startCollapse) triggerHaptic('tick', hapticsEnabled);
      onSpringCollapse(target, velocity);
    }
    window.setTimeout(() => {
      movedRef.current = false;
    }, 60);
  };
  const handleClickCapture = (e: React.MouseEvent) => {
    if (movedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  const dragHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
    onClickCapture: handleClickCapture,
  };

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
    <section className="t-agenda" aria-label="Agenda hari terpilih" {...dragHandlers}>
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
