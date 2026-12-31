import React, { useMemo, useRef, useState } from 'react';
import { formatDateKey, getHolidaysForDate } from '../data/holidays';
import { WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { getDaySummary, type HijriMethod } from '../lib/calendarMath';
import { getEventsForDate, type CalendarEvent } from '../lib/events';
import { triggerHaptic } from '../lib/haptics';

export interface DisplayLayers {
  showHijriPasaran: boolean;
  showFastingDots: boolean;
  showHolidayLabels: boolean;
}

interface CalendarGridProps {
  year: number;
  month: number; // 0-11
  selectedDateKey: string;
  todayKey: string;
  lang: LangCode;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  events: CalendarEvent[];
  layers: DisplayLayers;
  hapticsEnabled: boolean;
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

function buildMonthCells(year: number, month: number): CellItem[] {
  const first = new Date(year, month, 1);
  const startDow = first.getDay(); // 0 = Sun
  const cells: CellItem[] = [];
  const cursor = new Date(year, month, 1 - startDow);
  // Always 6 weeks = 42 cells so height stays stable across month swipes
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

/**
 * Zero-lag 3-month virtualized horizontal pager (keeps ONLY previous, current, next mounted).
 */
export const CalendarGrid: React.FC<CalendarGridProps> = ({
  year,
  month,
  selectedDateKey,
  todayKey,
  lang,
  hijriMethod,
  hijriOffset,
  maghribRollover,
  events,
  layers,
  hapticsEnabled,
  onSelectDate,
  onChangeMonth,
  onRescheduleEvent,
}) => {
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const pointerMovedRef = useRef(false);

  // Pre-load cap: strictly 3 months mounted (prev, current, next)
  const threeMonths = useMemo(() => {
    const prev = new Date(year, month - 1, 1);
    const curr = new Date(year, month, 1);
    const next = new Date(year, month + 1, 1);
    return [prev, curr, next].map((d) => ({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      cells: buildMonthCells(d.getFullYear(), d.getMonth()),
    }));
  }, [year, month]);

  const weekdays = WEEKDAY_SHORT[lang];

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    startXRef.current = e.touches[0].clientX;
    startYRef.current = e.touches[0].clientY;
    pointerMovedRef.current = false;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null || startYRef.current === null) return;
    const dx = e.touches[0].clientX - startXRef.current;
    const dy = e.touches[0].clientY - startYRef.current;
    if (!pointerMovedRef.current && Math.abs(dy) > Math.abs(dx)) {
      // Vertical scroll dominates; cancel horizontal swipe
      startXRef.current = null;
      setIsSwiping(false);
      setDragOffsetPx(0);
      return;
    }
    if (Math.abs(dx) > 10) pointerMovedRef.current = true;
    setDragOffsetPx(dx * 0.65);
  };

  const handleTouchEnd = () => {
    if (startXRef.current === null) return;
    if (dragOffsetPx < -60) {
      triggerHaptic('swipe', hapticsEnabled);
      onChangeMonth(1);
    } else if (dragOffsetPx > 60) {
      triggerHaptic('swipe', hapticsEnabled);
      onChangeMonth(-1);
    }
    startXRef.current = null;
    startYRef.current = null;
    setIsSwiping(false);
    setDragOffsetPx(0);
  };

  return (
    <div
      className="t-pager-viewport"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="t-pager-track"
        style={{
          transform: `translate3d(calc(-33.333333% + ${dragOffsetPx}px), 0, 0)`,
          transition: isSwiping ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {threeMonths.map((m) => (
          <div key={m.key} className="t-pager-slide">
            <div className="t-weekday-row" aria-hidden="true">
              {weekdays.map((wd, idx) => (
                <div
                  key={wd}
                  className="text-center text-xs font-semibold py-1"
                  style={{
                    color: idx === 0 ? 'var(--t-holiday-ink)' : 'var(--t-on-surface-muted)',
                  }}
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="t-calendar-grid" role="grid">
              {m.cells.map((cell) => {
                const summary = getDaySummary(
                  cell.date,
                  hijriMethod,
                  hijriOffset,
                  maghribRollover
                );
                const holidays = getHolidaysForDate(cell.dateKey);
                const hasNational = holidays.some((h) => h.type === 'national');
                const hasCuti = !hasNational && holidays.some((h) => h.type === 'cuti');
                const dayEvents = getEventsForDate(events, cell.dateKey);
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;
                const isDragOver = cell.dateKey === dragOverKey;
                const hasFasting =
                  layers.showFastingDots &&
                  summary.hijri.fastingTags.length > 0 &&
                  !summary.hijri.isFastingProhibited;

                const classes = ['t-date-cell'];
                if (!cell.isCurrentMonth) classes.push('is-outside');
                if (hasNational) classes.push('is-holiday');
                if (hasCuti) classes.push('is-cuti');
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
                    <span className="t-cell-greg">{cell.date.getDate()}</span>

                    {layers.showHijriPasaran && (
                      <span className="t-cell-sub">{summary.compactCellLabel}</span>
                    )}

                    <div className="t-cell-markers" aria-hidden="true">
                      {hasNational && layers.showHolidayLabels && (
                        <span
                          className="t-marker-dot"
                          style={{
                            backgroundColor: isSelected ? '#FFFFFF' : 'var(--t-holiday-ink)',
                          }}
                        />
                      )}
                      {hasCuti && layers.showHolidayLabels && (
                        <span
                          className="t-marker-dot"
                          style={{
                            backgroundColor: isSelected ? '#FFFFFF' : 'var(--t-cuti-ink)',
                          }}
                        />
                      )}
                      {hasFasting && (
                        <span
                          className="t-marker-dot"
                          style={{
                            backgroundColor: isSelected ? '#FFFFFF' : 'var(--t-fasting-ink)',
                          }}
                        />
                      )}
                      {dayEvents.length > 0 && (
                        <span
                          className="t-marker-dot"
                          style={{
                            backgroundColor: isSelected ? '#FFFFFF' : 'var(--t-secondary)',
                          }}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
