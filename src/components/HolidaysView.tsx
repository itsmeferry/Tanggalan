import React, { useMemo, useState } from 'react';
import {
  HOLIDAY_REGIONS,
  getHolidaysForYear,
  getLongWeekends,
  parseDateKey,
  type HolidayRegion,
} from '../data/holidays';
import { MONTH_NAMES, UI_TEXT, type LangCode } from '../data/i18n';

interface HolidaysViewProps {
  year: number;
  lang: LangCode;
  region: HolidayRegion;
  onChangeRegion: (r: HolidayRegion) => void;
  onJumpToDate: (date: Date) => void;
}

type FilterMode = 'all' | 'national' | 'cuti' | 'long';

export const HolidaysView: React.FC<HolidaysViewProps> = ({
  year,
  lang,
  region,
  onChangeRegion,
  onJumpToDate,
}) => {
  const t = UI_TEXT[lang];
  const [filter, setFilter] = useState<FilterMode>('all');
  const displayYear = year >= 2027 ? year : 2027;

  const allHolidays = useMemo(
    () => getHolidaysForYear(displayYear, region),
    [displayYear, region]
  );

  const longWeekends = useMemo(
    () => getLongWeekends(displayYear, region),
    [displayYear, region]
  );

  const regionMeta = HOLIDAY_REGIONS.find((r) => r.id === region)!;
  const natCount = allHolidays.filter((h) => h.type === 'national').length;
  const cutiCount = allHolidays.filter((h) => h.type === 'cuti').length;

  const visibleHolidays = useMemo(() => {
    if (filter === 'national') return allHolidays.filter((h) => h.type === 'national');
    if (filter === 'cuti') return allHolidays.filter((h) => h.type === 'cuti');
    return allHolidays;
  }, [allHolidays, filter]);

  const fmtDate = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')} ${MONTH_NAMES[lang][d.getMonth()]} ${d.getFullYear()}`;

  return (
    <div className="flex flex-col gap-5">
      <section className="t-card flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl">
              Hari Libur &amp; Long Weekend {displayYear}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
              {regionMeta.authority} · {natCount} Libur Nasional · {cutiCount} Cuti Bersama ·{' '}
              {longWeekends.length} Peluang Long Weekend
            </p>
          </div>

          {/* Switchable Region Selector (borderless tonal, zero flags) */}
          <div className="flex gap-2">
            {HOLIDAY_REGIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`t-option-pill ${region === r.id ? 'is-active' : ''}`}
                style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.8rem' }}
                onClick={() => onChangeRegion(r.id)}
              >
                {r.id} · {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Borderless Tonal Filter Tabs (no checkmarks, no thin active outlines) */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all' as FilterMode, label: `Semua (${allHolidays.length})` },
            { id: 'national' as FilterMode, label: `${t.holidays} (${natCount})` },
            { id: 'cuti' as FilterMode, label: `${t.cutiBersama} (${cutiCount})` },
            { id: 'long' as FilterMode, label: `Long Weekend (${longWeekends.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`t-option-pill ${filter === tab.id ? 'is-active-tonal' : ''}`}
              style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.8rem' }}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {filter === 'long' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {longWeekends.map((lw, idx) => (
            <button
              key={`${lw.start}-${idx}`}
              type="button"
              className="t-card border-0 cursor-pointer text-left flex flex-col gap-1.5"
              onClick={() => onJumpToDate(parseDateKey(lw.start))}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display font-extrabold text-2xl tabular-nums" style={{ color: 'var(--t-primary)' }}>
                  {lw.days} Hari
                </span>
                <span className="text-xs tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
                  {fmtDate(parseDateKey(lw.start)).replace(` ${displayYear}`, '')} –{' '}
                  {fmtDate(parseDateKey(lw.end)).replace(` ${displayYear}`, '')}
                </span>
              </div>
              <div className="font-display font-bold text-sm">{lw.title}</div>
              {lw.takeLeave && (
                <div className="text-xs" style={{ color: 'var(--t-secondary)' }}>
                  Saran ambil cuti 1 hari: {fmtDate(parseDateKey(lw.takeLeave))}
                </div>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleHolidays.map((h) => {
            const d = parseDateKey(h.date);
            return (
              <button
                key={`${h.region}-${h.date}-${h.name}`}
                type="button"
                className="t-card border-0 cursor-pointer text-left flex items-start gap-3.5"
                style={{ padding: 16 }}
                onClick={() => onJumpToDate(d)}
              >
                <div
                  className="rounded-2xl flex flex-col items-center justify-center shrink-0 tabular-nums"
                  style={{
                    width: 52,
                    height: 52,
                    backgroundColor:
                      h.type === 'national' ? 'var(--t-holiday-chip)' : 'var(--t-cuti-chip)',
                    color: h.type === 'national' ? 'var(--t-holiday-ink)' : 'var(--t-cuti-ink)',
                  }}
                >
                  <span className="font-display font-extrabold text-lg leading-none">
                    {String(d.getDate()).padStart(2, '0')}
                  </span>
                  <span className="text-[10px] font-semibold mt-0.5">
                    {MONTH_NAMES[lang][d.getMonth()].slice(0, 3)}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm leading-snug">{h.name}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                    {h.type === 'national' ? t.holidays : t.cutiBersama}
                    {h.note ? ` · ${h.note}` : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
