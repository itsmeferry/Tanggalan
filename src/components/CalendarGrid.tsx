import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatDateKey, getHolidaysForDate, type HolidayRegion } from '../data/holidays';
import { WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { getDaySummary, type HijriMethod } from '../lib/calendarMath';
import { eventColor, eventOnColor, getEventsForDate, type CalendarEvent } from '../lib/events';
import {
  COLLAPSE_PX,
  rubberBandCollapse,
  settleCollapseTarget,
  stretchProgress,
} from '../lib/collapse';
import { triggerHaptic } from '../lib/haptics';

export interface DisplayLayers {
  showHijriPasaran: boolean;
  showFastingDots: boolean;
  showHolidayLabels: boolean;
  highlightFullDayEvents: boolean;
  showHijri?: boolean;
  showPasaran?: boolean;
}

interface CalendarGridProps {
  year: number;
  month: number; // 0-11
  selectedDateKey: string;
  todayKey: string;
  lang: LangCode;
  region: HolidayRegion;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  weekStart?: 'mon' | 'sun';
  events: CalendarEvent[];
  showHolidays?: boolean;
  layers: DisplayLayers;
  hapticsEnabled: boolean;
  /** MELAR (-0.55) = cell melar pill event terlihat, 0 = bulan penuh, 1 = seminggu. */
  collapse?: number;
  collapseDragging?: boolean;
  onCollapseChange?: (collapse: number, dragging: boolean) => void;
  onSpringCollapse?: (target: number, velocityPerSec?: number) => void;
  onSelectDate: (date: Date) => void;
  onChangeMonth: (delta: number) => void;
  onRescheduleEvent: (eventId: string, newDateKey: string) => void;
}

interface CellItem {
  date: Date;
  dateKey: string;
  isCurrentMonth: boolean;
  isSunday: boolean;
}

function buildMonthCells(year: number, month: number, weekStart: 'mon' | 'sun' = 'mon'): CellItem[] {
  const first = new Date(year, month, 1);
  const startDow = weekStart === 'sun' ? first.getDay() : (first.getDay() + 6) % 7;
  const cells: CellItem[] = [];
  const cursor = new Date(year, month, 1 - startDow);
  for (let i = 0; i < 42; i++) {
    const dt = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    cells.push({
      date: dt,
      dateKey: formatDateKey(dt),
      isCurrentMonth: dt.getMonth() === month,
      isSunday: dt.getDay() === 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return cells;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  year,
  month,
  selectedDateKey,
  todayKey,
  lang,
  region,
  hijriMethod,
  hijriOffset,
  maghribRollover,
  weekStart = 'mon',
  events,
  showHolidays = true,
  layers,
  hapticsEnabled,
  collapse = 0,
  collapseDragging = false,
  onCollapseChange,
  onSpringCollapse,
  onSelectDate,
  onChangeMonth,
  onRescheduleEvent,
}) => {
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragXRef = useRef(0);
  const swipeRafRef = useRef<number | null>(null);
  const pendingSnapFromRef = useRef<number | null>(null);
  const pointerMovedRef = useRef(false);
  const lastWheelRef = useRef<number>(0);
  const collapseRef = useRef(collapse);
  collapseRef.current = collapse;
  const gestureRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    startCollapse: number;
    inDrawerEdge: boolean;
    mode: 'x' | 'y' | null;
    samples: { t: number; collapse: number }[];
    raf: number | null;
    pending: number | null;
  } | null>(null);

  useEffect(() => () => {
    if (swipeRafRef.current !== null) cancelAnimationFrame(swipeRafRef.current);
  }, []);

  // Animate new center month gently into place after a completed horizontal swipe
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || pendingSnapFromRef.current === null) return;
    const startPx = pendingSnapFromRef.current;
    pendingSnapFromRef.current = null;
    track.style.transition = 'none';
    track.style.transform = `translate3d(calc(-33.333333% + ${startPx}px), 0, 0)`;
    // Force style flush so the browser transitions smoothly to 0px
    void track.offsetWidth;
    track.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = 'translate3d(-33.333333%, 0, 0)';
  }, [year, month]);

  const threeMonths = useMemo(() => {
    const prev = new Date(year, month - 1, 1);
    const curr = new Date(year, month, 1);
    const next = new Date(year, month + 1, 1);
    return [prev, curr, next].map((d) => ({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      cells: buildMonthCells(d.getFullYear(), d.getMonth(), weekStart),
    }));
  }, [year, month, weekStart]);

  const weekdayOrder = weekStart === 'sun' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
  const weekdays = weekdayOrder.map((dow) => ({
    label: WEEKDAY_SHORT[lang][dow].charAt(0),
    isSunday: dow === 0,
  }));

  // Row of the selected date inside the viewed month (for the collapse).
  const selectedRow = useMemo(() => {
    const cells = threeMonths[1].cells;
    let idx = cells.findIndex((c) => c.dateKey === selectedDateKey);
    if (idx < 0) {
      const dayNum = Number(selectedDateKey.split('-')[2]);
      idx = cells.findIndex((c) => c.isCurrentMonth && c.date.getDate() === dayNum);
    }
    return idx < 0 ? 0 : Math.floor(idx / 7);
  }, [threeMonths, selectedDateKey]);

  // Gestur grid satu pintu (pointer): horizontal = ganti bulan mengikuti
  // jari, vertikal = cell melar (tarik bawah, menetap setelah ambang) /
  // menciut ke seminggu (tarik atas), sama seperti agenda.
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    gestureRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCollapse: collapseRef.current,
      inDrawerEdge: e.clientX <= 92,
      mode: null,
      samples: [{ t: performance.now(), collapse: collapseRef.current }],
      raf: null,
      pending: null,
    };
    pointerMovedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.mode) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        // Yield rightward drags inside the left edge zone so AppDrawer opens smoothly
        if (g.inDrawerEdge && dx > 0) {
          gestureRef.current = null;
          return;
        }
        g.mode = 'x';
        pointerMovedRef.current = true;
        try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer sintetis */ }
        if (trackRef.current) {
          trackRef.current.style.transition = 'none';
        }
      } else {
        g.mode = 'y';
        pointerMovedRef.current = true;
        try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer sintetis */ }
        onCollapseChange?.(collapseRef.current, true);
      }
    }
    if (g.mode === 'x') {
      dragXRef.current = dx * 0.68;
      if (swipeRafRef.current === null) {
        swipeRafRef.current = requestAnimationFrame(() => {
          swipeRafRef.current = null;
          if (trackRef.current) {
            trackRef.current.style.transform = `translate3d(calc(-33.333333% + ${dragXRef.current}px), 0, 0)`;
          }
        });
      }
      return;
    }
    const raw = g.startCollapse - dy / COLLAPSE_PX;
    const next = rubberBandCollapse(raw);
    g.pending = next;
    g.samples.push({ t: performance.now(), collapse: next });
    if (g.samples.length > 6) g.samples.shift();
    if (g.raf === null) {
      g.raf = requestAnimationFrame(() => {
        g.raf = null;
        if (g.pending !== null) onCollapseChange?.(g.pending, true);
      });
    }
  };

  const handlePointerEnd = (e: React.PointerEvent) => {
    const g = gestureRef.current;
    if (!g || e.pointerId !== g.id) return;
    gestureRef.current = null;
    if (g.raf !== null) cancelAnimationFrame(g.raf);
    if (swipeRafRef.current !== null) {
      cancelAnimationFrame(swipeRafRef.current);
      swipeRafRef.current = null;
    }
    if (g.mode === 'x') {
      const dx = e.clientX - g.startX;
      dragXRef.current = 0;
      if (dx < -56) {
        pendingSnapFromRef.current = 72;
        triggerHaptic('swipe', hapticsEnabled);
        onChangeMonth(1);
      } else if (dx > 56) {
        pendingSnapFromRef.current = -72;
        triggerHaptic('swipe', hapticsEnabled);
        onChangeMonth(-1);
      } else if (trackRef.current) {
        trackRef.current.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
        trackRef.current.style.transform = 'translate3d(-33.333333%, 0, 0)';
      }
    } else if (g.mode === 'y') {
      const now = performance.now();
      const recent = g.samples.filter((s) => now - s.t < 110);
      let velocity = 0;
      if (recent.length >= 2) {
        const first = recent[0];
        const lastS = recent[recent.length - 1];
        const dt = (lastS.t - first.t) / 1000;
        if (dt > 0.01) velocity = (lastS.collapse - first.collapse) / dt;
      }
      velocity = Math.max(-4, Math.min(4, velocity));
      const current = g.pending ?? collapseRef.current;
      if (g.pending !== null) onCollapseChange?.(g.pending, true);
      const target = settleCollapseTarget(current, velocity);
      if (target !== g.startCollapse) triggerHaptic('tick', hapticsEnabled);
      if (onSpringCollapse) onSpringCollapse(target, velocity);
      else onCollapseChange?.(target, false);
    }
    window.setTimeout(() => {
      pointerMovedRef.current = false;
    }, 60);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 28) return;
    const now = Date.now();
    if (now - lastWheelRef.current < 420) return;
    lastWheelRef.current = now;
    triggerHaptic('swipe', hapticsEnabled);
    onChangeMonth(e.deltaX > 0 ? 1 : -1);
  };

  const ROW_PITCH = 56; // 52px cell + 4px gap
  const prog = stretchProgress(collapse);
  const rowH = 52 + prog * 26; // max ~78px per baris (TGL-021)
  const gridHeight =
    collapse >= 0
      ? ROW_PITCH * 6 - 4 - ROW_PITCH * 5 * collapse
      : (rowH + 4) * 6 - 4;

  return (
    <div
      className="t-month-card"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      <div className="t-weekday-row" aria-hidden="true">
        {weekdays.map((wd, idx) => (
          <div key={idx} className={wd.isSunday ? 'is-sunday' : undefined}>
            {wd.label}
          </div>
        ))}
      </div>
      <div
        className="t-pager-viewport"
        data-collapse={collapse.toFixed(2)}
        onWheel={handleWheel}
        style={{
          height: gridHeight,
          transition: collapseDragging
            ? 'none'
            : 'height 450ms cubic-bezier(0.3, 0.9, 0.3, 1)',
        }}
      >
        <div
          ref={trackRef}
          className="t-pager-track"
          style={{
            transform: 'translate3d(-33.333333%, 0, 0)',
            transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {threeMonths.map((m) => (
            <div key={m.key} className="t-pager-slide">
              <div
                className="t-calendar-grid"
                role="grid"
                style={{
                  transform: `translateY(${-selectedRow * ROW_PITCH * Math.max(0, collapse)}px)`,
                  gridAutoRows: `${rowH}px`,
                  transition: collapseDragging
                    ? 'none'
                    : 'transform 450ms cubic-bezier(0.3, 0.9, 0.3, 1)',
                }}
              >
              {m.cells.map((cell) => {
                const summary = getDaySummary(
                  cell.date,
                  hijriMethod,
                  hijriOffset,
                  maghribRollover
                );
                const holidays = showHolidays ? getHolidaysForDate(cell.dateKey, region) : [];
                const hasNational = holidays.some((h) => h.type === 'national');
                const hasCuti = !hasNational && holidays.some((h) => h.type === 'cuti');
                const dayEvents = getEventsForDate(events, cell.dateKey);
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;
                const isDragOver = cell.dateKey === dragOverKey;

                const hasAllDayEvent = dayEvents.some((ev) => !ev.time);
                const shouldShadeFullDay =
                  layers.highlightFullDayEvents && (hasNational || hasCuti || hasAllDayEvent);

                const classes = ['t-date-cell'];
                if (!cell.isCurrentMonth) classes.push('is-outside');
                if (hasNational) classes.push('is-holiday');
                if (hasCuti) classes.push('is-cuti');
                if (shouldShadeFullDay) classes.push('is-full-day-shaded');
                if (cell.isSunday) classes.push('is-sunday');
                if (isToday) classes.push('is-today');
                if (isSelected) classes.push('is-selected');
                if (isDragOver) classes.push('is-drag-over');

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    aria-label={`${cell.date.getDate()} ${summary.javanese.weton} ${summary.hijri.day} ${summary.hijri.monthName}`}
                    className={classes.join(' ')}
                    style={
                      prog > 0
                        ? { height: rowH, minHeight: rowH, justifyContent: 'flex-start', overflow: 'hidden' }
                        : undefined
                    }
                    onClick={() => {
                      if (pointerMovedRef.current) return;
                      triggerHaptic('tick', hapticsEnabled);
                      onSelectDate(cell.date);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverKey(cell.dateKey);
                    }}
                    onDragLeave={() => setDragOverKey(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverKey(null);
                      const evId = e.dataTransfer.getData('text/plain');
                      if (evId) {
                        triggerHaptic('confirm', hapticsEnabled);
                        onRescheduleEvent(evId, cell.dateKey);
                      }
                    }}
                  >
                    <span
                      className="t-cell-greg"
                      style={
                        prog > 0
                          ? { height: 22, lineHeight: '22px' }
                          : undefined
                      }
                    >
                      {cell.date.getDate()}
                    </span>

                    {(() => {
                      const wantHijri = layers.showHijri ?? layers.showHijriPasaran;
                      const wantPasaran = layers.showPasaran ?? layers.showHijriPasaran;
                      if ((!wantHijri && !wantPasaran) || prog >= 0.42) return null;
                      const subLabel =
                        wantHijri && wantPasaran
                          ? summary.compactCellLabel
                          : wantHijri
                            ? `${summary.hijri.day} H`
                            : summary.javanese.pasaran;
                      return (
                        <span
                          className="t-cell-sub"
                          style={{
                            opacity: Math.max(0, 1 - prog * 2.5),
                            maxHeight: Math.max(0, 10 * (1 - prog * 2.2)),
                            overflow: 'hidden',
                          }}
                        >
                          {subLabel}
                        </span>
                      );
                    })()}

                    {(() => {
                      const dotColors: string[] = [];
                      if (hasNational && layers.showHolidayLabels) dotColors.push('#E05252');
                      if (hasCuti && layers.showHolidayLabels) dotColors.push('#F2B63C');
                      if (layers.showFastingDots && summary.hijri.fastingTags.length > 0) dotColors.push('#39C98E');
                      for (const ev of dayEvents) {
                        if (dotColors.length >= 4) break;
                        dotColors.push(eventColor(ev));
                      }
                      const visibleDots = dotColors.slice(0, 4);
                      return (
                        <div
                          className="t-cell-dots"
                          aria-hidden="true"
                          style={
                            prog > 0
                              ? {
                                  opacity: Math.max(0, 1 - prog * 3.5),
                                  maxHeight: Math.max(0, 6 * (1 - prog * 2.5)),
                                  minHeight: 0,
                                  marginTop: Math.max(0, 2 * (1 - prog * 2.5)),
                                  overflow: 'hidden',
                                }
                              : undefined
                          }
                        >
                          {visibleDots.map((color, idx) => (
                            <span
                              key={`${cell.dateKey}-dot-${idx}`}
                              className="t-marker-dot"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      );
                    })()}

                    {prog > 0.08 && dayEvents.length > 0 && (
                      <span className="t-cell-pills" aria-hidden="true">
                        {dayEvents.slice(0, 2).map((ev, pillIdx) => {
                          const threshold = pillIdx === 0 ? 0.1 : 0.36;
                          const lp = Math.max(0, Math.min(1, (prog - threshold) / 0.28));
                          return (
                            <span
                              key={ev.id}
                              className="t-cell-pill"
                              style={{
                                backgroundColor: eventColor(ev),
                                color: eventOnColor(ev),
                                opacity: lp,
                                transform: `translateY(${(1 - lp) * 3}px)`,
                              }}
                            >
                              {ev.emoji ? `${ev.emoji} ` : ''}
                              {ev.title}
                            </span>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <span
                            className="t-cell-pill is-more"
                            style={{
                              opacity: Math.max(0, Math.min(1, (prog - 0.56) / 0.28)),
                              transform: `translateY(${(1 - Math.max(0, Math.min(1, (prog - 0.56) / 0.28))) * 2}px)`,
                            }}
                          >
                            +{dayEvents.length - 2}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
