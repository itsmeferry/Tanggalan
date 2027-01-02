import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDateKey, getHolidaysForDate, type HolidayRegion } from '../data/holidays';
import { MONTH_NAMES, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { getActivePalette, type GlobalThemeId } from '../data/palettes';
import { getShio } from '../lib/calendarMath';

interface YearOverviewViewProps {
  year: number;
  todayKey: string;
  lang: LangCode;
  region: HolidayRegion;
  globalTheme: GlobalThemeId;
  onChangeYear: (year: number) => void;
  onSelectMonth: (monthIndex: number) => void;
  onSelectDate: (date: Date) => void;
}

/** Aligns any year to a clean 12-year picker block (e.g. 2025 – 2036). */
function yearRangeStartFor(year: number): number {
  return Math.floor((year - 2025) / 12) * 12 + 2025;
}

export const YearOverviewView: React.FC<YearOverviewViewProps> = ({
  year,
  todayKey,
  lang,
  region,
  globalTheme,
  onChangeYear,
  onSelectMonth,
  onSelectDate,
}) => {
  const months = MONTH_NAMES[lang];
  const wd = WEEKDAY_SHORT[lang].map((w) => w.slice(0, 1));
  const currentYear = Number(todayKey.slice(0, 4)) || new Date().getFullYear();

  // Mid-year (July 1) avoids the pre-Imlek boundary so the year displays its primary Shio.
  const yearShio = getShio(new Date(year, 6, 1));

  // Bottom-sheet 4x3 year picker state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerRangeStart, setPickerRangeStart] = useState(() => yearRangeStartFor(year));

  // Fast directional slide transition when changing year (<= 220ms GPU translate3d)
  const [slideDir, setSlideDir] = useState<'left' | 'right' | null>(null);
  const prevYearRef = useRef(year);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (prevYearRef.current !== year) {
      setSlideDir(year > prevYearRef.current ? 'left' : 'right');
      prevYearRef.current = year;
    }
    if (pickerOpen) {
      setPickerRangeStart(yearRangeStartFor(year));
    }
  }, [year, pickerOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pickerOpen]);

  const handleOpenPicker = () => {
    setPickerRangeStart(yearRangeStartFor(year));
    setPickerOpen(true);
  };

  const handleStepYear = (delta: number) => {
    setSlideDir(delta > 0 ? 'left' : 'right');
    onChangeYear(year + delta);
  };

  const handleSelectPickerYear = (targetYear: number) => {
    if (targetYear !== year) {
      setSlideDir(targetYear > year ? 'left' : 'right');
      onChangeYear(targetYear);
    }
    setPickerOpen(false);
  };

  const handleGridTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleGridTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      handleStepYear(dx < 0 ? 1 : -1);
    }
  };

  const pickerYears = Array.from({ length: 12 }, (_, idx) => pickerRangeStart + idx);
  const animClass =
    slideDir === 'left'
      ? 't-year-slide-left'
      : slideDir === 'right'
        ? 't-year-slide-right'
        : '';

  return (
    <div className="flex flex-col gap-3">
      <section className="t-card t-year-header-card">
        <div className="min-w-0 flex flex-col gap-1">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <h1
              className="font-display font-extrabold text-xl sm:text-2xl tabular-nums leading-none"
              style={{ color: 'var(--t-primary-ink)' }}
            >
              {year}
            </h1>
            <span className="t-year-shio-pill" aria-label={`Shio tahun ${year}: ${yearShio}`}>
              · {yearShio}
            </span>
          </div>
          <p className="text-[11px] truncate" style={{ color: 'var(--t-on-surface-muted)' }}>
            12 Bulan · {region}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="t-icon-btn t-year-nav-btn"
            aria-label="Tahun sebelumnya"
            onClick={() => handleStepYear(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            className="t-option-pill is-active-tonal t-year-picker-trigger tabular-nums"
            aria-label={`Pilih tahun (saat ini ${year})`}
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            onClick={handleOpenPicker}
          >
            {year}
          </button>
          <button
            type="button"
            className="t-icon-btn t-year-nav-btn"
            aria-label="Tahun berikutnya"
            onClick={() => handleStepYear(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </section>

      <div
        key={year}
        className={`grid grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3 t-year-grid-surface ${animClass}`}
        onTouchStart={handleGridTouchStart}
        onTouchEnd={handleGridTouchEnd}
      >
        {months.map((mName, mIdx) => {
          const palette = getActivePalette(globalTheme, mIdx);
          const first = new Date(year, mIdx, 1);
          const startDow = first.getDay();
          const daysInMonth = new Date(year, mIdx + 1, 0).getDate();
          const blanks = Array.from({ length: startDow });
          const days = Array.from({ length: daysInMonth }, (_, i) => new Date(year, mIdx, i + 1));

          return (
            <section
              key={mName}
              className="t-card flex flex-col gap-1.5 min-w-0"
              style={{ borderRadius: 14, padding: '8px 6px' }}
            >
              <button
                type="button"
                className="flex items-center justify-between gap-1 border-0 bg-transparent cursor-pointer text-left p-0 min-w-0"
                onClick={() => onSelectMonth(mIdx)}
              >
                <div className="flex items-baseline gap-1 min-w-0">
                  <span
                    className="font-display font-extrabold text-[11px] sm:text-sm tabular-nums shrink-0"
                    style={{ color: palette.primary }}
                  >
                    {mIdx + 1}
                  </span>
                  <span
                    className="font-display font-bold text-[10px] sm:text-xs truncate"
                    style={{ color: 'var(--t-on-surface)' }}
                  >
                    {mName}
                  </span>
                </div>
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: palette.primary }}
                  aria-hidden="true"
                />
              </button>

              <div className="t-year-mini-grid" style={{ gap: 1 }}>
                {wd.map((w, i) => (
                  <div
                    key={`${mIdx}-wd-${i}`}
                    className="text-center font-semibold pb-0.5"
                    style={{
                      fontSize: '7.5px',
                      lineHeight: 1.1,
                      color: i === 0 ? 'var(--t-holiday-ink)' : 'var(--t-on-surface-muted)',
                    }}
                  >
                    {w}
                  </div>
                ))}

                {blanks.map((_, i) => (
                  <div key={`${mIdx}-b-${i}`} style={{ height: 17 }} />
                ))}

                {days.map((d) => {
                  const key = formatDateKey(d);
                  const holidays = getHolidaysForDate(key, region);
                  const isNat = holidays.some((h) => h.type === 'national');
                  const isCuti = !isNat && holidays.some((h) => h.type === 'cuti');
                  const isToday = key === todayKey;
                  const isSun = d.getDay() === 0;

                  return (
                    <button
                      key={key}
                      type="button"
                      className="border-0 cursor-pointer rounded-full font-semibold tabular-nums flex items-center justify-center p-0"
                      style={{
                        height: 17,
                        fontSize: '8.5px',
                        lineHeight: 1,
                        backgroundColor: isToday
                          ? palette.primary
                          : isNat
                            ? 'var(--t-holiday-chip)'
                            : isCuti
                              ? 'var(--t-cuti-chip)'
                              : 'transparent',
                        color: isToday
                          ? '#FFFFFF'
                          : isNat || isSun
                            ? 'var(--t-holiday-ink)'
                            : isCuti
                              ? 'var(--t-cuti-ink)'
                              : 'var(--t-on-surface)',
                      }}
                      onClick={() => onSelectDate(d)}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Samsung Calendar-style Year Picker Bottom Sheet (borderless, Good Shadow, no blur) */}
      {pickerOpen && (
        <div
          className="t-yp-backdrop"
          role="presentation"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="t-yp-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Tahun"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="t-yp-handle" aria-hidden="true" />
            <div className="t-yp-head">
              <div className="t-yp-range-label tabular-nums">
                {pickerRangeStart} – {pickerRangeStart + 11}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="t-yp-nav-btn"
                  aria-label="Rentang tahun sebelumnya"
                  onClick={() => setPickerRangeStart((r) => r - 12)}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="t-yp-nav-btn"
                  aria-label="Rentang tahun berikutnya"
                  onClick={() => setPickerRangeStart((r) => r + 12)}
                >
                  <ChevronRight size={18} />
                </button>
                <button
                  type="button"
                  className="t-yp-nav-btn"
                  aria-label="Tutup pemilih tahun"
                  onClick={() => setPickerOpen(false)}
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="t-yp-grid">
              {pickerYears.map((y) => {
                const isActive = y === year;
                const isCurrent = y === currentYear;
                return (
                  <button
                    key={y}
                    type="button"
                    className={`t-yp-cell tabular-nums${isActive ? ' is-active' : ''}${!isActive && isCurrent ? ' is-current' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => handleSelectPickerYear(y)}
                  >
                    <span className="t-yp-cell-num">{y}</span>
                    <span className="t-yp-cell-shio">{getShio(new Date(y, 6, 1))}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
