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
    <div className="flex flex-col gap-5">
      <section className="t-card flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tabular-nums" style={{ color: 'var(--t-primary)' }}>
            {year}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
            Ikhtisar 12 Bulan · Wilayah {region}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="t-icon-btn"
            aria-label="Tahun sebelumnya"
            onClick={() => onChangeYear(year - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="t-option-pill is-active-tonal"
            style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.82rem' }}
            onClick={() => onChangeYear(2027)}
          >
            2027
          </button>
          <button
            type="button"
            className="t-icon-btn"
            aria-label="Tahun berikutnya"
            onClick={() => onChangeYear(year + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {months.map((mName, mIdx) => {
          const palette = getActivePalette(globalTheme, mIdx);
          const first = new Date(year, mIdx, 1);
          const startDow = first.getDay();
          const daysInMonth = new Date(year, mIdx + 1, 0).getDate();
          const blanks = Array.from({ length: startDow });
          const days = Array.from({ length: daysInMonth }, (_, i) => new Date(year, mIdx, i + 1));

          return (
            <section key={mName} className="t-card flex flex-col gap-3" style={{ padding: 16 }}>
              <button
                type="button"
                className="flex items-center justify-between gap-2 border-0 bg-transparent cursor-pointer text-left p-0"
                onClick={() => onSelectMonth(mIdx)}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="font-display font-extrabold text-lg tabular-nums"
                    style={{ color: palette.primary }}
                  >
                    {String(mIdx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-display font-bold text-sm" style={{ color: 'var(--t-on-surface)' }}>
                    {mName}
                  </span>
                </div>
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: palette.primary }}
                  aria-hidden="true"
                />
              </button>

              <div className="t-year-mini-grid">
                {wd.map((w, i) => (
                  <div
                    key={`${mIdx}-wd-${i}`}
                    className="text-center text-[10px] font-semibold pb-1"
                    style={{ color: i === 0 ? 'var(--t-holiday-ink)' : 'var(--t-on-surface-muted)' }}
                  >
                    {w}
                  </div>
                ))}

                {blanks.map((_, i) => (
                  <div key={`${mIdx}-b-${i}`} />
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
                      className="border-0 cursor-pointer rounded-lg text-[11px] font-semibold tabular-nums flex items-center justify-center"
                      style={{
                        height: 26,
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
