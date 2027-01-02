import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatDateKey, getHolidaysForDate, type HolidayRegion } from '../data/holidays';
import { WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { getDaySummary, type HijriMethod } from '../lib/calendarMath';
import { eventColor, eventOnColor, getEventsForDate, type CalendarEvent } from '../lib/events';
import {
  COLLAPSE_PX,
  rubberBandCollapse,
  settleCollapseTarget,
} from '../lib/collapse';
import { triggerHaptic } from '../lib/haptics';
import { StickerIcon } from './StickerPicker';
import { EventAccentIcon } from './EventAccentIcon';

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
  /** MELAR (-0.55) = 6 baris merenggang pill event terlihat, 0 = bulan penuh, 1 = seminggu. */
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
  stickerId?: string;
  dayEvents: CalendarEvent[];
}

export const GRID_ROW_HEIGHT = 52;
export const GRID_ROW_GAP = 4;
export const GRID_ROW_PITCH = GRID_ROW_HEIGHT + GRID_ROW_GAP; // 56px
export const GRID_FULL_HEIGHT = GRID_ROW_PITCH * 6 - GRID_ROW_GAP; // 332px
export const GRID_COLLAPSE_SHIFT = GRID_ROW_PITCH * 5; // 280px
/** Extra vertical height opened per week row when stretched to MELAR (-0.55). */
export const GRID_STRETCH_ROW_EXTRA = 30;
/** Full extra viewport height across all 6 rows at MELAR. */
export const GRID_STRETCH_TOTAL_EXTRA = GRID_STRETCH_ROW_EXTRA * 6; // 180px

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
  pointerMovedRef: React.MutableRefObject<boolean>;
  hapticsEnabled: boolean;
  onSelectDate: (date: Date) => void;
  onDragOverKey: (dateKey: string | null) => void;
  onRescheduleEvent: (eventId: string, newDateKey: string) => void;
}

/**
 * TGL-062: Event pills are always mounted in the DOM (zero mount/unmount jump!)
 * and driven continuously 1:1 from pixel 1 via CSS custom properties
 * (--t-pill-op, --t-pill-y, --t-sub-op) updated inside rAF with 0 React re-renders.
 */
const DayCell = React.memo<DayCellProps>(({
  cell,
  isSelected,
  isToday,
  isDragOver,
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

      {cell.stickerId && (
        <span className="t-cell-sticker-mini" aria-hidden="true">
          <StickerIcon stickerId={cell.stickerId} size={13} badge />
        </span>
      )}

      {cell.subLabel && (
        <span className="t-cell-sub t-cell-sub-stretch">{cell.subLabel}</span>
      )}

      <div className="t-cell-dots t-cell-dots-stretch" aria-hidden="true">
        {cell.dotColors.map((color, idx) => (
          <span
            key={`${cell.dateKey}-dot-${idx}`}
            className="t-marker-dot"
            style={{ backgroundColor: color }}
          />
        ))}
      </div>

      {cell.dayEvents.length > 0 && (
        <span className="t-cell-pills t-cell-pills-live" aria-hidden="true">
          {cell.dayEvents.slice(0, 2).map((ev) => (
            <span
              key={ev.id}
              className="t-cell-pill t-cell-pill-live"
              style={{
                backgroundColor: eventColor(ev),
                color: eventOnColor(ev),
              }}
            >
              {ev.stickerId ? (
                <StickerIcon
                  stickerId={ev.stickerId}
                  size={9}
                  badge={false}
                  monoColor={eventOnColor(ev)}
                  className="t-cell-pill-sticker"
                />
              ) : ev.emoji ? (
                <EventAccentIcon value={ev.emoji} size={9} />
              ) : null}
              {ev.title}
            </span>
          ))}
          {cell.dayEvents.length > 2 && (
            <span className="t-cell-pill t-cell-pill-live is-more">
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
  onCollapseChange,
  onSpringCollapse,
  onSelectedRowChange,
  onSelectDate,
  onChangeMonth,
  onRescheduleEvent,
}) => {
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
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

  const onCollapseChangeRef = useRef(onCollapseChange);
  const onSpringCollapseRef = useRef(onSpringCollapse);
  const onChangeMonthRef = useRef(onChangeMonth);
  const hapticsRef = useRef(hapticsEnabled);
  onCollapseChangeRef.current = onCollapseChange;
  onSpringCollapseRef.current = onSpringCollapse;
  onChangeMonthRef.current = onChangeMonth;
  hapticsRef.current = hapticsEnabled;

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
    track.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = 'translate3d(-33.333333%, 0, 0)';
  }, [year, month]);

  // Precompute all 3 months' metadata once (grouped into 6 week rows each!)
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
          stickerId: dayEvents.find((ev) => Boolean(ev.stickerId))?.stickerId,
          dayEvents,
        };
      });

      const rows: PreparedCell[][] = [];
      for (let r = 0; r < 6; r++) {
        rows.push(prepared.slice(r * 7, r * 7 + 7));
      }

      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        cells: prepared,
        rows,
      };
    });
  }, [year, month, weekStart, hijriMethod, hijriOffset, maghribRollover, showHolidays, region, events, layers]);

  const weekdayOrder = weekStart === 'sun' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
  const weekdays = weekdayOrder.map((dow) => ({
    label: WEEKDAY_SHORT[lang][dow].charAt(0),
    isSunday: dow === 0,
  }));

  // Row of the selected date inside the viewed month (0..5)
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

  // TGL-062: Pure touch-only gesture handling (`touchstart` / `touchmove` / `touchend` / `touchcancel`)
  // No pointer* mixing so Android WebView never emits duplicate events or fake pointercancel.
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    let g: {
      id: number;
      startX: number;
      startY: number;
      startCollapse: number;
      inDrawerEdge: boolean;
      mode: 'x' | 'y' | null;
      samples: { t: number; collapse: number }[];
      raf: number | null;
      pending: number | null;
    } | null = null;

    const findTouch = (list: TouchList, id: number): Touch | null => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === id) return list[i];
      }
      return null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      g = {
        id: t.identifier,
        startX: t.clientX,
        startY: t.clientY,
        startCollapse: collapseRef.current,
        inDrawerEdge: t.clientX <= 64,
        mode: null,
        samples: [{ t: performance.now(), collapse: collapseRef.current }],
        raf: null,
        pending: null,
      };
      pointerMovedRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!g) return;
      const t = findTouch(e.touches, g.id);
      if (!t) return;
      const dx = t.clientX - g.startX;
      const dy = t.clientY - g.startY;
      // Yield rightward edge drags (x <= 64px) immediately to AppDrawer
      if (!g.mode && g.inDrawerEdge && dx > 4 && dx > Math.abs(dy)) {
        g = null;
        return;
      }
      if (!g.mode) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          g.mode = 'x';
          pointerMovedRef.current = true;
          if (trackRef.current) trackRef.current.style.transition = 'none';
        } else {
          g.mode = 'y';
          pointerMovedRef.current = true;
          onCollapseChangeRef.current?.(collapseRef.current, true);
        }
      }
      if (e.cancelable) e.preventDefault();
      if (g.mode === 'x') {
        dragXRef.current = dx * 0.72;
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
          if (!g) return;
          g.raf = null;
          if (g.pending !== null) {
            collapseRef.current = g.pending;
            onCollapseChangeRef.current?.(g.pending, true);
          }
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!g) return;
      const ended = findTouch(e.changedTouches, g.id);
      if (!ended && e.touches.length > 0) return;
      const currentG = g;
      g = null;
      if (currentG.raf !== null) cancelAnimationFrame(currentG.raf);
      if (swipeRafRef.current !== null) {
        cancelAnimationFrame(swipeRafRef.current);
        swipeRafRef.current = null;
      }
      if (currentG.mode === 'x') {
        const dx = ended ? ended.clientX - currentG.startX : dragXRef.current / 0.72;
        dragXRef.current = 0;
        if (dx < -54) {
          pendingSnapFromRef.current = 68;
          triggerHaptic('swipe', hapticsRef.current);
          onChangeMonthRef.current(1);
        } else if (dx > 54) {
          pendingSnapFromRef.current = -68;
          triggerHaptic('swipe', hapticsRef.current);
          onChangeMonthRef.current(-1);
        } else if (trackRef.current) {
          trackRef.current.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
          trackRef.current.style.transform = 'translate3d(-33.333333%, 0, 0)';
        }
      } else if (currentG.mode === 'y') {
        const now = performance.now();
        const recent = currentG.samples.filter((s) => now - s.t < 110);
        let velocity = 0;
        if (recent.length >= 2) {
          const first = recent[0];
          const lastS = recent[recent.length - 1];
          const dt = (lastS.t - first.t) / 1000;
          if (dt > 0.01) velocity = (lastS.collapse - first.collapse) / dt;
        }
        velocity = Math.max(-4, Math.min(4, velocity));
        const current = currentG.pending ?? collapseRef.current;
        collapseRef.current = current;
        onCollapseChangeRef.current?.(current, true);
        const target = settleCollapseTarget(current, velocity, currentG.startCollapse);
        if (target !== currentG.startCollapse) triggerHaptic('tick', hapticsRef.current);
        if (onSpringCollapseRef.current) onSpringCollapseRef.current(target, velocity);
        else onCollapseChangeRef.current?.(target, false);
      }
      window.setTimeout(() => {
        pointerMovedRef.current = false;
      }, 60);
    };

    card.addEventListener('touchstart', onTouchStart, { passive: true });
    card.addEventListener('touchmove', onTouchMove, { passive: false });
    card.addEventListener('touchend', onTouchEnd, { passive: true });
    card.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      if (g?.raf) cancelAnimationFrame(g.raf);
      card.removeEventListener('touchstart', onTouchStart);
      card.removeEventListener('touchmove', onTouchMove);
      card.removeEventListener('touchend', onTouchEnd);
      card.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [collapseRef]);

  const handleDragOverKey = useCallback((k: string | null) => {
    setDragOverKey(k);
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 28) return;
    const now = Date.now();
    if (now - lastWheelRef.current < 420) return;
    lastWheelRef.current = now;
    triggerHaptic('swipe', hapticsEnabled);
    onChangeMonth(e.deltaX > 0 ? 1 : -1);
  };

  return (
    <div
      ref={cardRef}
      className="t-month-card is-gpu-rows"
      data-collapse-state={collapse > 0.5 ? 'week' : collapse < -0.2 ? 'stretched' : 'month'}
    >
      <div className="t-weekday-row" aria-hidden="true">
        {weekdays.map((wd, idx) => (
          <div key={idx} className={wd.isSunday ? 'is-sunday' : undefined}>
            {wd.label}
          </div>
        ))}
      </div>
      <div
        className="t-pager-viewport is-gpu-rows"
        onWheel={handleWheel}
      >
        <div
          ref={trackRef}
          className="t-pager-track"
          style={{
            transform: 'translate3d(-33.333333%, 0, 0)',
            transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {threeMonths.map((m) => (
            <div key={m.key} className="t-pager-slide">
              <div className="t-calendar-rows" role="grid">
                {m.rows.map((rowCells, rIdx) => (
                  <div
                    key={`${m.key}-r${rIdx}`}
                    className={`t-week-row t-week-row-${rIdx}`}
                    role="row"
                    style={{
                      top: `${rIdx * GRID_ROW_PITCH}px`,
                      transform: `translate3d(0, var(--t-row-y-${rIdx}, 0px), 0)`,
                      opacity: rIdx === selectedRow ? 1 : 'var(--t-other-row-op, 1)',
                    }}
                  >
                    {rowCells.map((cell) => (
                      <DayCell
                        key={cell.dateKey}
                        cell={cell}
                        isSelected={cell.dateKey === selectedDateKey}
                        isToday={cell.dateKey === todayKey}
                        isDragOver={cell.dateKey === dragOverKey}
                        pointerMovedRef={pointerMovedRef}
                        hapticsEnabled={hapticsEnabled}
                        onSelectDate={onSelectDate}
                        onDragOverKey={handleDragOverKey}
                        onRescheduleEvent={onRescheduleEvent}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
