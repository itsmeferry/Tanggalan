import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateKey, getHolidaysForDate, type HolidayRegion } from '../data/holidays';
import { MONTH_NAMES, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { getActivePalette, type GlobalThemeId } from '../data/palettes';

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

  return (
    <div className="flex flex-col gap-3">
      <section className="t-card flex items-center justify-between gap-3" style={{ padding: '10px 14px', borderRadius: 18 }}>
        <div className="min-w-0">
          <h1 className="font-display font-extrabold text-xl sm:text-2xl tabular-nums leading-tight" style={{ color: 'var(--t-primary)' }}>
            {year}
          </h1>
          <p className="text-[11px] truncate" style={{ color: 'var(--t-on-surface-muted)' }}>
            12 Bulan · {region}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="t-icon-btn"
            style={{ minWidth: 38, minHeight: 38, width: 38, height: 38 }}
            aria-label="Tahun sebelumnya"
            onClick={() => onChangeYear(year - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="t-option-pill is-active-tonal"
            style={{ minHeight: 36, padding: '4px 12px', fontSize: '0.78rem' }}
            onClick={() => onChangeYear(2027)}
          >
            2027
          </button>
          <button
            type="button"
            className="t-icon-btn"
            style={{ minWidth: 38, minHeight: 38, width: 38, height: 38 }}
            aria-label="Tahun berikutnya"
            onClick={() => onChangeYear(year + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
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
    </div>
  );
};
