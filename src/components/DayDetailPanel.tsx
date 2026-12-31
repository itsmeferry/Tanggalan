import React from 'react';
import { CalendarPlus, Download, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { getHolidaysForDate } from '../data/holidays';
import { MONTH_NAMES, UI_TEXT, WEEKDAY_FULL, type LangCode } from '../data/i18n';
import type { PaletteDefinition } from '../data/palettes';
import type { DaySummary } from '../lib/calendarMath';
import {
  EVENT_CATEGORY_META,
  exportEventsToIcs,
  exportWhatsAppCardPng,
  type CalendarEvent,
} from '../lib/events';
import { triggerHaptic } from '../lib/haptics';

interface DayDetailPanelProps {
  summary: DaySummary;
  palette: PaletteDefinition;
  lang: LangCode;
  events: CalendarEvent[];
  hapticsEnabled: boolean;
  onAddEvent: () => void;
  onDeleteEvent: (id: string) => void;
  onClose?: () => void;
  onToast: (msg: string) => void;
}

export const DayDetailPanel: React.FC<DayDetailPanelProps> = ({
  summary,
  palette,
  lang,
  events,
  hapticsEnabled,
  onAddEvent,
  onDeleteEvent,
  onClose,
  onToast,
}) => {
  const t = UI_TEXT[lang];
  const monthName = MONTH_NAMES[lang][summary.date.getMonth()];
  const weekday = WEEKDAY_FULL[lang][summary.date.getDay()];
  const holidays = getHolidaysForDate(summary.dateKey);

  const handlePngExport = () => {
    triggerHaptic('confirm', hapticsEnabled);
    exportWhatsAppCardPng(
      summary,
      palette,
      holidays.map((h) => h.name),
      events,
      monthName
    );
    onToast(t.copiedToast);
  };

  const handleSingleIcs = () => {
    triggerHaptic('tick', hapticsEnabled);
    exportEventsToIcs(events, `tanggalan-${summary.dateKey}.ics`);
    onToast(t.copiedToast);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className="text-xs font-semibold tabular-nums"
            style={{ color: 'var(--t-on-surface-muted)' }}
          >
            {weekday} · {monthName} {summary.date.getFullYear()}
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <span
              className="font-display font-extrabold tabular-nums leading-none"
              style={{ fontSize: '2.75rem', color: 'var(--t-primary)' }}
            >
              {String(summary.date.getDate()).padStart(2, '0')}
            </span>
            <span className="font-display font-bold text-lg" style={{ color: 'var(--t-on-surface)' }}>
              {summary.javanese.weton}
            </span>
          </div>
          <p
            className="text-xs mt-1.5 tabular-nums"
            style={{ color: 'var(--t-on-surface-muted)' }}
          >
            {t.weekOfYear} {summary.isoWeek} · {t.dayOfYear} {summary.dayOfYear} · {t.daysLeft}{' '}
            {summary.daysLeftInYear}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            className="t-icon-btn"
            aria-label="Tutup"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Holidays & Islamic Markers */}
      {(holidays.length > 0 ||
        summary.hijri.events.length > 0 ||
        summary.hijri.fastingTags.length > 0 ||
        summary.hijri.isSacredMonth ||
        summary.hijri.isSidangIsbat) && (
        <div className="flex flex-col gap-2">
          {holidays.map((h) => (
            <div
              key={`${h.date}-${h.name}`}
              className="t-card-tonal"
              style={{
                backgroundColor:
                  h.type === 'national' ? 'var(--t-holiday-chip)' : 'var(--t-cuti-chip)',
                color: h.type === 'national' ? 'var(--t-holiday-ink)' : 'var(--t-cuti-ink)',
              }}
            >
              <div className="text-xs font-semibold">
                {h.type === 'national' ? t.holidays : t.cutiBersama}
              </div>
              <div className="font-display font-bold text-sm mt-0.5">{h.name}</div>
              {h.note && <div className="text-xs mt-0.5 opacity-85">{h.note}</div>}
            </div>
          ))}

          {summary.hijri.events.map((ev) => (
            <div
              key={ev}
              className="t-card-tonal"
              style={{
                backgroundColor: summary.hijri.isFastingProhibited
                  ? 'var(--t-holiday-chip)'
                  : 'var(--t-primary-container)',
                color: summary.hijri.isFastingProhibited
                  ? 'var(--t-holiday-ink)'
                  : 'var(--t-on-primary-container)',
              }}
            >
              <div className="text-xs font-semibold">Momentum Hijriah</div>
              <div className="font-display font-bold text-sm mt-0.5">{ev}</div>
            </div>
          ))}

          {summary.hijri.fastingTags.length > 0 && (
            <div
              className="t-card-tonal"
              style={{
                backgroundColor: 'var(--t-fasting-chip)',
                color: 'var(--t-fasting-ink)',
              }}
            >
              <div className="text-xs font-semibold">{t.sunnahFasting}</div>
              <div className="text-sm font-medium mt-0.5">
                {summary.hijri.fastingTags.join(' · ')}
              </div>
            </div>
          )}

          {(summary.hijri.isSacredMonth || summary.hijri.isSidangIsbat) && (
            <p className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
              {[
                summary.hijri.isSacredMonth ? `${t.sacredMonth} (${summary.hijri.monthName})` : '',
                summary.hijri.isSidangIsbat ? t.sidangIsbat : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
      )}

      {/* 2x2 Dual Calendar & Astrology Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="t-card-tonal">
          <div className="text-xs font-medium" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.hijriDate}
          </div>
          <div className="font-display font-bold text-sm mt-1 tabular-nums">
            {summary.hijri.day} {summary.hijri.monthName}
          </div>
          <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
            {summary.hijri.year} H
          </div>
        </div>

        <div className="t-card-tonal">
          <div className="text-xs font-medium" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.javaDate}
          </div>
          <div className="font-display font-bold text-sm mt-1 tabular-nums">
            {summary.javanese.day} {summary.javanese.sasiName}
          </div>
          <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
            {summary.javanese.year} · {summary.javanese.windu}
          </div>
        </div>

        <div className="t-card-tonal">
          <div className="text-xs font-medium" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.neptu} · {t.wuku}
          </div>
          <div className="font-display font-bold text-sm mt-1 tabular-nums">
            {summary.javanese.neptuTotal} ({summary.javanese.hariNeptu}+{summary.javanese.pasaranNeptu})
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
            Wuku {summary.javanese.wuku}
          </div>
        </div>

        <div className="t-card-tonal">
          <div className="text-xs font-medium" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.shio} · {t.zodiac}
          </div>
          <div className="font-display font-bold text-sm mt-1">{summary.shio}</div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
            {summary.zodiac}
          </div>
        </div>
      </div>

      {/* Cultural Notes, Pancasuda & Pranata Mangsa */}
      <div className="t-card-tonal flex flex-col gap-2">
        <div>
          <div className="text-xs font-semibold" style={{ color: 'var(--t-primary)' }}>
            {t.pancasuda}: {summary.javanese.pancasuda.name}
          </div>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--t-on-surface-muted)' }}>
            {summary.javanese.pancasuda.meaning}
          </p>
        </div>

        <div style={{ borderTop: '1px solid var(--t-divider)', paddingTop: 8 }}>
          <div className="text-xs font-semibold" style={{ color: 'var(--t-primary)' }}>
            {t.pranataMangsa}: {summary.javanese.pranataMangsa.name} ·{' '}
            {summary.javanese.pranataMangsa.season}
          </div>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--t-on-surface-muted)' }}>
            {summary.javanese.pranataMangsa.sign}
          </p>
        </div>

        <div style={{ borderTop: '1px solid var(--t-divider)', paddingTop: 8 }}>
          <div className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
            Wewaran: {summary.javanese.wewaran.sadwara} · {summary.javanese.wewaran.asthawara} ·{' '}
            {summary.javanese.wewaran.sangawara}
          </div>
          <div className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.culturalNote}: {summary.javanese.culturalNote}
          </div>
        </div>
      </div>

      {/* Local Events List (draggable across calendar dates on desktop) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-display font-bold text-sm">{t.events}</h3>
          <button
            type="button"
            className="t-option-pill is-active-tonal"
            style={{ minHeight: 36, padding: '4px 12px', fontSize: '0.78rem' }}
            onClick={() => {
              triggerHaptic('tick', hapticsEnabled);
              onAddEvent();
            }}
          >
            <CalendarPlus size={14} />
            {t.addEvent}
          </button>
        </div>

        {events.length === 0 ? (
          <p className="text-xs py-3" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.noEvents}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {events.map((ev) => {
              const meta = EVENT_CATEGORY_META[ev.category];
              return (
                <div
                  key={ev.id}
                  draggable
                  onDragStart={(e) => {
                    triggerHaptic('longPress', hapticsEnabled);
                    e.dataTransfer.setData('text/plain', ev.id);
                  }}
                  className="t-card-tonal flex items-start justify-between gap-3 cursor-grab active:cursor-grabbing"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold" style={{ color: meta.color }}>
                      {[
                        meta.label,
                        ev.time ?? '',
                        ev.repeat === 'selapan'
                          ? 'Selapan (35 hari)'
                          : ev.repeat !== 'none'
                          ? ev.repeat
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    <div className="font-display font-semibold text-sm mt-0.5 truncate">
                      {ev.title}
                    </div>
                    {ev.notes && (
                      <div
                        className="text-xs mt-0.5 leading-snug"
                        style={{ color: 'var(--t-on-surface-muted)' }}
                      >
                        {ev.notes}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="t-icon-btn"
                    style={{ minWidth: 36, minHeight: 36 }}
                    aria-label={t.delete}
                    onClick={() => onDeleteEvent(ev.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" className="t-btn-primary flex-1" onClick={handlePngExport}>
          <ImageIcon size={16} />
          {t.exportPng}
        </button>
        {events.length > 0 && (
          <button type="button" className="t-option-pill" onClick={handleSingleIcs}>
            <Download size={15} />
            {t.exportIcs}
          </button>
        )}
      </div>
    </div>
  );
};
