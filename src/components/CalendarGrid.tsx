import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  collapseRef?: React.MutableRefObject<number>;
  collapseDragging?: boolean;
  onCollapseChange?: (collapse: number, dragging: boolean) => void;
  onSpringCollapse?: (target: number, velocityPerSec?: number) => void;
  onSelectedRowChange?: (row: number) => void;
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

interface PreparedCell extends CellItem {
  dayNum: number;
  ariaLabel: string;
  hasNational: boolean;
  hasCuti: boolean;
  shouldShadeFullDay: boolean;
  subLabel: string | null;
  dotColors: string[];
  dayEvents: CalendarEvent[];
}

export const GRID_ROW_HEIGHT = 52;
export const GRID_ROW_GAP = 4;
export const GRID_ROW_PITCH = GRID_ROW_HEIGHT + GRID_ROW_GAP; // 56px
export const GRID_FULL_HEIGHT = GRID_ROW_PITCH * 6 - GRID_ROW_GAP; // 332px
export const GRID_COLLAPSE_SHIFT = GRID_ROW_PITCH * 5; // 280px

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

interface DayCellProps {
  cell: PreparedCell;
  isSelected: boolean;
  isToday: boolean;
  isDragOver: boolean;
  showPills: boolean;
  pillProgress: number;
  pointerMovedRef: React.MutableRefObject<boolean>;
  hapticsEnabled: boolean;
  onSelectDate: (date: Date) => void;
  onDragOverKey: (dateKey: string | null) => void;
  onRescheduleEvent: (eventId: string, newDateKey: string) => void;
}

const DayCell = React.memo<DayCellProps>(({
  cell,
  isSelected,
  isToday,
  isDragOver,
  showPills,
  pillProgress,
  pointerMovedRef,
  hapticsEnabled,
  onSelectDate,
  onDragOverKey,
  onRescheduleEvent,
}) => {
  const classes = ['t-date-cell'];
  if (!cell.isCurrentMonth) classes.push('is-outside');
  if (cell.hasNational) classes.push('is-holiday');
  if (cell.hasCuti) classes.push('is-cuti');
  if (cell.shouldShadeFullDay) classes.push('is-full-day-shaded');
  if (cell.isSunday) classes.push('is-sunday');
  if (isToday) classes.push('is-today');
  if (isSelected) classes.push('is-selected');
  if (isDragOver) classes.push('is-drag-over');

  const subOpacity = showPills ? Math.max(0, 1 - pillProgress * 2.6) : 1;
  const dotsOpacity = showPills ? Math.max(0, 1 - pillProgress * 3.2) : 1;

  return (
    <button
      type="button"
      role="gridcell"
      aria-selected={isSelected}
      aria-label={cell.ariaLabel}
      className={classes.join(' ')}
      onClick={() => {
        if (pointerMovedRef.current) return;
        triggerHaptic('tick', hapticsEnabled);
        onSelectDate(cell.date);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOverKey(cell.dateKey);
      }}
      onDragLeave={() => onDragOverKey(null)}
      onDrop={(e) => {
        e.preventDefault();
        onDragOverKey(null);
        const evId = e.dataTransfer.getData('text/plain');
        if (evId) {
          triggerHaptic('confirm', hapticsEnabled);
          onRescheduleEvent(evId, cell.dateKey);
        }
      }}
    >
      <span className="t-cell-greg">{cell.dayNum}</span>

      {cell.subLabel && (
        <span
          className="t-cell-sub"
          style={showPills ? { opacity: subOpacity } : undefined}
        >
          {cell.subLabel}
        </span>
      )}

      <div
        className="t-cell-dots"
        aria-hidden="true"
        style={showPills ? { opacity: dotsOpacity } : undefined}
      >
        {cell.dotColors.map((color, idx) => (
          <span
            key={`${cell.dateKey}-dot-${idx}`}
            className="t-marker-dot"
            style={{ backgroundColor: color }}
          />
        ))}
      </div>

      {showPills && cell.dayEvents.length > 0 && (
        <span className="t-cell-pills" aria-hidden="true">
          {cell.dayEvents.slice(0, 2).map((ev, pillIdx) => {
            const threshold = pillIdx === 0 ? 0.1 : 0.36;
            const lp = Math.max(0, Math.min(1, (pillProgress - threshold) / 0.28));
            return (
              <span
                key={ev.id}
                className="t-cell-pill"
                style={{
                  backgroundColor: eventColor(ev),
                  color: eventOnColor(ev),
                  opacity: lp,
                  transform: `translate3d(0, ${(1 - lp) * 3}px, 0)`,
                }}
              >
                {ev.emoji ? `${ev.emoji} ` : ''}
                {ev.title}
              </span>
            );
          })}
          {cell.dayEvents.length > 2 && (
            <span
              className="t-cell-pill is-more"
              style={{
                opacity: Math.max(0, Math.min(1, (pillProgress - 0.56) / 0.28)),
              }}
            >
              +{cell.dayEvents.length - 2}
            </span>
          )}
        </span>
      )}
    </button>
  );
});
DayCell.displayName = 'DayCell';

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
  collapseRef: externalCollapseRef,
  collapseDragging = false,
  onCollapseChange,
  onSpringCollapse,
  onSelectedRowChange,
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
  const internalCollapseRef = useRef(collapse);
  const collapseRef = externalCollapseRef ?? internalCollapseRef;
  if (!externalCollapseRef) {
    internalCollapseRef.current = collapse;
  }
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
    void track.offsetWidth;
    track.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = 'translate3d(-33.333333%, 0, 0)';
  }, [year, month]);

  // Precompute all 3 months' metadata once (zero Hijri/Javanese math during vertical drag!)
  const threeMonths = useMemo(() => {
    const wantHijri = layers.showHijri ?? layers.showHijriPasaran;
    const wantPasaran = layers.showPasaran ?? layers.showHijriPasaran;
    const prev = new Date(year, month - 1, 1);
    const curr = new Date(year, month, 1);
    const next = new Date(year, month + 1, 1);
    return [prev, curr, next].map((d) => {
      const rawCells = buildMonthCells(d.getFullYear(), d.getMonth(), weekStart);
      const prepared: PreparedCell[] = rawCells.map((cell) => {
        const summary = getDaySummary(cell.date, hijriMethod, hijriOffset, maghribRollover);
        const holidays = showHolidays ? getHolidaysForDate(cell.dateKey, region) : [];
        const hasNational = holidays.some((h) => h.type === 'national');
        const hasCuti = !hasNational && holidays.some((h) => h.type === 'cuti');
        const dayEvents = getEventsForDate(events, cell.dateKey);
        const hasAllDayEvent = dayEvents.some((ev) => !ev.time);
        const shouldShadeFullDay =
          layers.highlightFullDayEvents && (hasNational || hasCuti || hasAllDayEvent);

        const subLabel =
          !wantHijri && !wantPasaran
            ? null
            : wantHijri && wantPasaran
              ? summary.compactCellLabel
              : wantHijri
                ? `${summary.hijri.day} H`
                : summary.javanese.pasaran;

        const dotColors: string[] = [];
        if (hasNational && layers.showHolidayLabels) dotColors.push('#E05252');
        if (hasCuti && layers.showHolidayLabels) dotColors.push('#F2B63C');
        if (layers.showFastingDots && summary.hijri.fastingTags.length > 0) dotColors.push('#39C98E');
        for (const ev of dayEvents) {
          if (dotColors.length >= 4) break;
          dotColors.push(eventColor(ev));
        }

        return {
          ...cell,
          dayNum: cell.date.getDate(),
          ariaLabel: `${cell.date.getDate()} ${summary.javanese.weton} ${summary.hijri.day} ${summary.hijri.monthName}`,
          hasNational,
          hasCuti,
          shouldShadeFullDay,
          subLabel,
          dotColors: dotColors.slice(0, 4),
          dayEvents,
        };
      });
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        cells: prepared,
      };
    });
  }, [year, month, weekStart, hijriMethod, hijriOffset, maghribRollover, showHolidays, region, events, layers]);

  const weekdayOrder = weekStart === 'sun' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
  const weekdays = weekdayOrder.map((dow) => ({
    label: WEEKDAY_SHORT[lang][dow].charAt(0),
    isSunday: dow === 0,
  }));

  // Row of the selected date inside the viewed month (for GPU collapse translate3d).
  const selectedRow = useMemo(() => {
    const cells = threeMonths[1].cells;
    let idx = cells.findIndex((c) => c.dateKey === selectedDateKey);
    if (idx < 0) {
      const dayNum = Number(selectedDateKey.split('-')[2]);
      idx = cells.findIndex((c) => c.isCurrentMonth && c.dayNum === dayNum);
    }
    return idx < 0 ? 0 : Math.floor(idx / 7);
  }, [threeMonths, selectedDateKey]);

  useEffect(() => {
    onSelectedRowChange?.(selectedRow);
  }, [selectedRow, onSelectedRowChange]);

  const handleDragOverKey = useCallback((k: string | null) => {
    setDragOverKey(k);
  }, []);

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
    // TGL-060: Yield rightward edge swipes IMMEDIATELY before capturing pointer
    if (!g.mode && g.inDrawerEdge && dx > 4 && dx > Math.abs(dy)) {
      gestureRef.current = null;
      return;
    }
    if (!g.mode) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) > Math.abs(dy)) {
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
        if (g.pending !== null) {
          collapseRef.current = g.pending;
          onCollapseChange?.(g.pending, true);
        }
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
      collapseRef.current = current;
      onCollapseChange?.(current, true);
      const target = settleCollapseTarget(current, velocity, g.startCollapse);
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

  // TGL-061: Zero-reflow GPU-only vertical collapse via CSS custom properties set directly in rAF.
  // Expanded pills (.is-stretched) only activate AFTER spring settles at MELAR, never mid-drag!
  const prog = stretchProgress(collapse);
  const showPills = !collapseDragging && collapse <= -0.5;
  const pillProgress = showPills ? Math.max(0, Math.min(1, prog)) : 0;

  return (
    <div
      className={`t-month-card is-gpu-collapse${showPills ? ' is-stretched' : ''}`}
      data-collapse-state={collapse > 0.5 ? 'week' : showPills ? 'stretched' : 'month'}
      style={
        showPills
          ? ({ ['--t-stretch-row-h' as string]: `${Math.round(GRID_ROW_HEIGHT + prog * 26)}px` } as React.CSSProperties)
          : {
              clipPath: 'inset(0px 0px var(--t-clip-bottom, 0px) 0px round 18px)',
            }
      }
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
        className="t-pager-viewport is-gpu-collapse"
        data-collapse={collapse.toFixed(2)}
        onWheel={handleWheel}
        style={{
          height: showPills ? undefined : GRID_FULL_HEIGHT,
          overflow: 'hidden',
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
                className="t-calendar-grid is-gpu-collapse"
                role="grid"
                style={{
                  transform: showPills
                    ? 'translate3d(0, 0, 0)'
                    : 'translate3d(0, var(--t-grid-y, 0px), 0) scaleY(var(--t-stretch-sy, 1))',
                  transformOrigin: 'top center',
                }}
              >
                {m.cells.map((cell) => (
                  <DayCell
                    key={cell.dateKey}
                    cell={cell}
                    isSelected={cell.dateKey === selectedDateKey}
                    isToday={cell.dateKey === todayKey}
                    isDragOver={cell.dateKey === dragOverKey}
                    showPills={showPills}
                    pillProgress={pillProgress}
                    pointerMovedRef={pointerMovedRef}
                    hapticsEnabled={hapticsEnabled}
                    onSelectDate={onSelectDate}
                    onDragOverKey={handleDragOverKey}
                    onRescheduleEvent={onRescheduleEvent}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
