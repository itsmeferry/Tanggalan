import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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

  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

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

  const updateScrollEdges = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    updateScrollEdges();
    const el = stripRef.current;
    if (!el) return;

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollEdges) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateScrollEdges, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
    };
  }, [updateScrollEdges, allHolidays.length, longWeekends.length, lang]);

  const scrollFilterStrip = (direction: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(160, Math.round(el.clientWidth * 0.65)), behavior: 'smooth' });
  };

  const fmtDate = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')} ${MONTH_NAMES[lang][d.getMonth()]} ${d.getFullYear()}`;

  const filterTabs: { id: FilterMode; label: string }[] = [
    { id: 'all', label: `Semua (${allHolidays.length})` },
    { id: 'national', label: `${t.holidays} (${natCount})` },
    { id: 'cuti', label: `${t.cutiBersama} (${cutiCount})` },
    { id: 'long', label: `Long Weekend (${longWeekends.length})` },
  ];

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

        {/* Single-line Horizontal Filter Carousel with Auto-Hide <> & 3-Stop Edge Fades */}
        <div className="t-pill-carousel">
          <div
            className={`t-pill-fade is-left${canScrollLeft ? ' is-visible' : ''}`}
            aria-hidden="true"
          />
          <div
            ref={stripRef}
            className="t-pill-strip"
            role="tablist"
            aria-label="Filter hari libur"
            onScroll={updateScrollEdges}
          >
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                className={`t-option-pill t-pill-item ${filter === tab.id ? 'is-active-tonal' : ''}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div
            className={`t-pill-fade is-right${canScrollRight ? ' is-visible' : ''}`}
            aria-hidden="true"
          />

          <button
            type="button"
            className={`t-pill-arrow is-left${canScrollLeft ? ' is-visible' : ''}`}
            aria-label="Geser filter ke kiri"
            tabIndex={canScrollLeft ? 0 : -1}
            onClick={() => scrollFilterStrip(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className={`t-pill-arrow is-right${canScrollRight ? ' is-visible' : ''}`}
            aria-label="Geser filter ke kanan"
            tabIndex={canScrollRight ? 0 : -1}
            onClick={() => scrollFilterStrip(1)}
          >
            <ChevronRight size={16} />
          </button>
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
                <span className="font-display font-extrabold text-2xl tabular-nums" style={{ color: 'var(--t-primary-ink)' }}>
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
