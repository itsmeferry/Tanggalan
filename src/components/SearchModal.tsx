import React, { useMemo, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { getHolidaysForYear, type HolidayRegion } from '../data/holidays';
import { MONTH_NAMES, UI_TEXT, type LangCode } from '../data/i18n';
import { calendarMeta,
  EVENT_CATEGORY_META, type CalendarEvent, type EventCategory } from '../lib/events';
import { getDaySummary, type HijriMethod } from '../lib/calendarMath';
import { triggerHaptic } from '../lib/haptics';
import { getPlainEmojiPrefix } from './EventAccentIcon';

type KeyFilter = 'all' | 'national' | 'cuti' | 'fasting' | 'tradition';

interface SearchModalProps {
  year: number;
  lang: LangCode;
  region: HolidayRegion;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  events: CalendarEvent[];
  hapticsEnabled: boolean;
  onJumpToDate: (date: Date) => void;
  onClose: () => void;
}

interface SearchResultItem {
  id: string;
  date: Date;
  dateKey: string;
  title: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  accentBg: string;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  year,
  lang,
  region,
  hijriMethod,
  hijriOffset,
  maghribRollover,
  events,
  hapticsEnabled,
  onJumpToDate,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const [query, setQuery] = useState('');
  const [keyFilter, setKeyFilter] = useState<KeyFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');

  const keyPills: { id: KeyFilter; label: string }[] = [
    { id: 'all', label: t.keyEventsAll },
    { id: 'national', label: t.holidays },
    { id: 'cuti', label: t.cutiBersama },
    { id: 'fasting', label: t.sunnahFasting },
    { id: 'tradition', label: 'Tradisi' },
  ];

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResultItem[] = [];
    const monthNames = MONTH_NAMES[lang];

    const fmtDate = (d: Date) => `${d.getDate()} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;

    // 1. User local events
    if (keyFilter === 'all' || keyFilter === 'tradition') {
      for (const ev of events) {
        if (keyFilter === 'tradition' && ev.category !== 'tradition') continue;
        if (categoryFilter !== 'all' && ev.category !== categoryFilter) continue;
        const [y, m, d] = ev.date.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const meta = calendarMeta(ev.category);
        const haystack = `${ev.title} ${ev.notes ?? ''} ${meta.label}`.toLowerCase();
        if (q && !haystack.includes(q)) continue;
        items.push({
          id: `ev-${ev.id}`,
          date: dt,
          dateKey: ev.date,
          title: `${getPlainEmojiPrefix(ev.emoji)}${ev.title}`,
          subtitle: `${fmtDate(dt)}${ev.time ? ` · ${ev.time}` : ' · Seharian'}`,
          badge: meta.label,
          accentColor: meta.color,
          accentBg: meta.bg,
        });
      }
    }

    // 2. Holidays & Cuti Bersama for active year
    if (
      categoryFilter === 'all' &&
      (keyFilter === 'all' || keyFilter === 'national' || keyFilter === 'cuti')
    ) {
      const holidays = getHolidaysForYear(year, region);
      for (const h of holidays) {
        if (keyFilter === 'national' && h.type !== 'national') continue;
        if (keyFilter === 'cuti' && h.type !== 'cuti') continue;
        const [y, m, d] = h.date.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const label = h.type === 'national' ? t.holidays : t.cutiBersama;
        if (q && !`${h.name} ${label}`.toLowerCase().includes(q)) continue;
        items.push({
          id: `hol-${h.date}-${h.name}`,
          date: dt,
          dateKey: h.date,
          title: h.name,
          subtitle: fmtDate(dt),
          badge: label,
          accentColor: h.type === 'national' ? 'var(--t-holiday-ink)' : 'var(--t-cuti-ink)',
          accentBg: h.type === 'national' ? 'var(--t-holiday-chip)' : 'var(--t-cuti-chip)',
        });
      }
    }

    // 3. Key Islamic fasting highlights for active year
    if (categoryFilter === 'all' && keyFilter === 'fasting') {
      const cursor = new Date(year, 0, 1);
      while (cursor.getFullYear() === year && items.length < 48) {
        const dt = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
        const summary = getDaySummary(dt, hijriMethod, hijriOffset, maghribRollover);
        if (summary.hijri.fastingTags.length > 0 && !summary.hijri.isFastingProhibited) {
          const title = summary.hijri.fastingTags.join(' · ');
          const haystack = `${title} ${summary.hijri.monthName} ${summary.javanese.weton}`.toLowerCase();
          if (!q || haystack.includes(q)) {
            items.push({
              id: `fast-${summary.dateKey}`,
              date: dt,
              dateKey: summary.dateKey,
              title,
              subtitle: `${fmtDate(dt)} · ${summary.hijri.day} ${summary.hijri.monthName}`,
              badge: t.sunnahFasting,
              accentColor: 'var(--t-fasting-ink)',
              accentBg: 'var(--t-fasting-chip)',
            });
          }
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    return items.sort((a, b) => a.dateKey.localeCompare(b.dateKey)).slice(0, 60);
  }, [
    query,
    keyFilter,
    categoryFilter,
    events,
    year,
    region,
    lang,
    hijriMethod,
    hijriOffset,
    maghribRollover,
    t.holidays,
    t.cutiBersama,
    t.sunnahFasting,
  ]);

  return (
    <div
      className="t-sheet-backdrop is-modal floating-blur"
      role="dialog"
      aria-modal="true"
      aria-label={t.searchTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="t-sheet-panel flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display font-bold text-lg">{t.searchTitle}</h2>
          <button
            type="button"
            className="t-icon-btn"
            aria-label={t.cancel}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative">
          <Search
            size={18}
            style={{
              position: 'absolute',
              left: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--t-on-surface-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            className="t-input"
            style={{ paddingLeft: 42 }}
            placeholder={t.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        {/* "Key events" pill row above calendar/color filters */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.keyEventsLabel}
          </span>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {keyPills.map((pill) => (
              <button
                key={pill.id}
                type="button"
                className={`t-option-pill ${keyFilter === pill.id ? 'is-active' : ''}`}
                style={{ minHeight: 36, padding: '5px 14px', fontSize: '0.8rem' }}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  setKeyFilter(pill.id);
                }}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Calendar / Color Category Filter Row (borderless tonal, zero checkmarks) */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            className={`t-option-pill ${categoryFilter === 'all' ? 'is-active-tonal' : ''}`}
            style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.76rem' }}
            onClick={() => {
              triggerHaptic('tick', hapticsEnabled);
              setCategoryFilter('all');
            }}
          >
            Semua warna
          </button>
          {(Object.keys(EVENT_CATEGORY_META) as EventCategory[]).map((cat) => {
            const meta = EVENT_CATEGORY_META[cat];
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                className="t-option-pill"
                style={{
                  minHeight: 34,
                  padding: '4px 12px',
                  fontSize: '0.76rem',
                  backgroundColor: active ? meta.bg : 'var(--t-surface-tonal)',
                  color: active ? meta.color : 'var(--t-on-surface)',
                  fontWeight: active ? 700 : 500,
                }}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  setCategoryFilter(cat);
                  if (keyFilter !== 'all') setKeyFilter('all');
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 9999,
                    backgroundColor: meta.color,
                    display: 'inline-block',
                  }}
                />
                {meta.label}
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
          {results.length === 0 ? (
            <div className="t-card-tonal text-center py-8">
              <Calendar size={24} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm" style={{ color: 'var(--t-on-surface-muted)' }}>
                {t.noSearchResults}
              </p>
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                className="t-card-tonal border-0 cursor-pointer flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.99]"
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onJumpToDate(item.date);
                  onClose();
                }}
              >
                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm truncate">{item.title}</div>
                  <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
                    {item.subtitle}
                  </div>
                </div>
                <span
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0"
                  style={{ backgroundColor: item.accentBg, color: item.accentColor }}
                >
                  {item.badge}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
