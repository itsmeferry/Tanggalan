import React, { useState } from 'react';
import { CalendarPlus, ChevronDown, Download, Image as ImageIcon, Pencil, Trash2, X } from 'lucide-react';
import { getHolidaysForDate, type HolidayRegion } from '../data/holidays';
import { MONTH_NAMES, UI_TEXT, WEEKDAY_FULL, type LangCode } from '../data/i18n';
import type { PaletteDefinition } from '../data/palettes';
import type { DaySummary } from '../lib/calendarMath';
import {
  calendarMeta,
  exportEventsToIcs,
  exportWhatsAppCardPng,
  isRecurringEvent,
  occurrenceStartForDate,
  repeatLabel,
  type CalendarEvent,
} from '../lib/events';
import { EventDetailBody } from './EventDetailSheet';
import { triggerHaptic } from '../lib/haptics';
import { EventAccentIcon } from './EventAccentIcon';

interface DayDetailPanelProps {
  summary: DaySummary;
  palette: PaletteDefinition;
  lang: LangCode;
  region: HolidayRegion;
  events: CalendarEvent[];
  hapticsEnabled: boolean;
  onAddEvent: () => void;
  onEditEvent: (ev: CalendarEvent, occurrenceDateKey?: string) => void;
  onDeleteEvent: (id: string, occurrenceDateKey?: string) => void;
  onRemoveAttachment: (eventId: string, attachmentId: string | undefined) => void;
  onClose?: () => void;
  onToast: (msg: string) => void;
}

export const DayDetailPanel: React.FC<DayDetailPanelProps> = ({
  summary,
  palette,
  lang,
  region,
  events,
  hapticsEnabled,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
  onRemoveAttachment,
  onClose,
  onToast,
}) => {
  const t = UI_TEXT[lang];
  const monthName = MONTH_NAMES[lang][summary.date.getMonth()];
  const weekday = WEEKDAY_FULL[lang][summary.date.getDay()];
  const holidays = getHolidaysForDate(summary.dateKey, region);
  const [confirmDeleteEv, setConfirmDeleteEv] = useState<CalendarEvent | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const occurrenceOf = (ev: CalendarEvent): string | undefined =>
    occurrenceStartForDate(ev, summary.dateKey) ?? undefined;

  const handlePngExport = (mode: 'light' | 'dark') => {
    triggerHaptic('confirm', hapticsEnabled);
    exportWhatsAppCardPng(
      summary,
      palette,
      holidays.map((h) => h.name),
      events,
      monthName,
      mode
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
          <button type="button" className="t-icon-btn" aria-label="Tutup" onClick={onClose}>
            <X size={18} />
          </button>
        )}
      </div>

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
                {h.type === 'national' ? t.holidays : t.cutiBersama} · {h.region}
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

      <div className="grid grid-cols-2 gap-3">
        <div className="t-card-tonal">
          <div className="text-xs font-medium" style={{ color: 'var(--t-on-surface-muted)' }}>
            {t.hijriDate}
          </div>
          <div className="font-display font-bold text-sm mt-1 tabular-nums">
            {summary.hijri.day} {summary.hijri.monthName}
          </div>
          <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
            {summary.hijri.year} H{summary.hijri.isEstimate ? ' · perkiraan (ikhbar NU belum ada)' : ''}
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
              const meta = calendarMeta(ev.category);
              const expanded = expandedId === ev.id;
              return (
                <div
                  key={ev.id}
                  draggable
                  onDragStart={(e) => {
                    triggerHaptic('longPress', hapticsEnabled);
                    e.dataTransfer.setData('text/plain', ev.id);
                  }}
                  className="t-card-tonal cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      className="t-detail-toggle min-w-0"
                      aria-expanded={expanded}
                      aria-label={`Detail acara ${ev.title}`}
                      onClick={() => setExpandedId(expanded ? null : ev.id)}
                    >
                      <span className="text-xs font-semibold" style={{ color: meta.color }}>
                        {[
                          meta.label,
                          ev.time ? ev.time.replace(':', '.') : 'Seharian',
                          repeatLabel(ev) ?? '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      <span className="font-display font-semibold text-sm mt-0.5 block">
                        <EventAccentIcon value={ev.emoji} size={13} />
                        {ev.title}
                      </span>
                      {!expanded && ev.notes && (
                        <span
                          className="text-xs mt-0.5 leading-snug block"
                          style={{ color: 'var(--t-on-surface-muted)' }}
                        >
                          {ev.notes}
                        </span>
                      )}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        className="t-icon-btn"
                        style={{ minWidth: 34, minHeight: 34 }}
                        aria-label={expanded ? 'Tutup detail' : 'Buka detail'}
                        aria-expanded={expanded}
                        onClick={() => setExpandedId(expanded ? null : ev.id)}
                      >
                        <ChevronDown
                          size={15}
                          style={{
                            transform: expanded ? 'rotate(180deg)' : undefined,
                            transition: 'transform 180ms ease',
                          }}
                        />
                      </button>
                      <button
                        type="button"
                        className="t-icon-btn"
                        style={{ minWidth: 34, minHeight: 34 }}
                        aria-label={t.editEvent}
                        onClick={() => onEditEvent(ev, occurrenceOf(ev))}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="t-icon-btn"
                        style={{ minWidth: 34, minHeight: 34 }}
                        aria-label={t.delete}
                        onClick={() => setConfirmDeleteEv(ev)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <EventDetailBody
                      ev={ev}
                      occurrenceDateKey={occurrenceOf(ev)}
                      onEdit={onEditEvent}
                      onDelete={onDeleteEvent}
                      onRemoveAttachment={onRemoveAttachment}
                      onToast={onToast}
                      onDeleted={() => setExpandedId(null)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Light & Dark Canvas PNG + .ics exports */}
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          className="t-option-pill is-active-tonal flex-1"
          style={{ fontSize: '0.78rem', padding: '8px 12px' }}
          onClick={() => handlePngExport('light')}
        >
          <ImageIcon size={15} />
          {t.exportPngLight}
        </button>
        <button
          type="button"
          className="t-option-pill flex-1"
          style={{ fontSize: '0.78rem', padding: '8px 12px' }}
          onClick={() => handlePngExport('dark')}
        >
          <ImageIcon size={15} />
          {t.exportPngDark}
        </button>
        {events.length > 0 && (
          <button
            type="button"
            className="t-option-pill w-full"
            style={{ fontSize: '0.8rem' }}
            onClick={handleSingleIcs}
          >
            <Download size={15} />
            {t.exportIcs}
          </button>
        )}
      </div>

      {/* Konfirmasi hapus: acara berulang memilih kejadian ini vs seri */}
      {confirmDeleteEv && (
        <div
          className="t-sheet-backdrop floating-blur is-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t.confirmDeleteTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteEv(null);
          }}
        >
          <div className="t-sheet-panel flex flex-col gap-4" style={{ maxWidth: 420 }}>
            <div>
              <h3 className="font-display font-bold text-lg">{t.confirmDeleteTitle}</h3>
              <p className="text-sm mt-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                {isRecurringEvent(confirmDeleteEv)
                  ? 'Acara ini berulang. Hapus kejadian pada tanggal ini saja, atau seluruh serinya ke Sampah?'
                  : t.confirmDeleteBody}
              </p>
              <div className="t-card-tonal mt-3 text-sm font-semibold">
                <EventAccentIcon value={confirmDeleteEv.emoji} size={13} />
                {confirmDeleteEv.title}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {isRecurringEvent(confirmDeleteEv) && occurrenceOf(confirmDeleteEv) && (
                <button
                  type="button"
                  className="t-btn-danger"
                  onClick={() => {
                    onDeleteEvent(confirmDeleteEv.id, occurrenceOf(confirmDeleteEv));
                    setConfirmDeleteEv(null);
                  }}
                >
                  Hapus kejadian ini saja
                </button>
              )}
              <button
                type="button"
                className="t-btn-danger"
                onClick={() => {
                  onDeleteEvent(confirmDeleteEv.id);
                  setConfirmDeleteEv(null);
                }}
              >
                {isRecurringEvent(confirmDeleteEv) ? 'Hapus seluruh seri' : t.delete}
              </button>
              <button
                type="button"
                className="t-option-pill"
                onClick={() => setConfirmDeleteEv(null)}
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
