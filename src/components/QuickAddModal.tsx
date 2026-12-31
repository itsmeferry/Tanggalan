import React, { useState } from 'react';
import { X } from 'lucide-react';
import { UI_TEXT, type LangCode } from '../data/i18n';
import { formatDateKey } from '../data/holidays';
import {
  EVENT_CATEGORY_META,
  parseNaturalLanguageEvent,
  type CalendarEvent,
  type EventCategory,
  type EventRepeat,
} from '../lib/events';
import { triggerHaptic } from '../lib/haptics';

interface QuickAddModalProps {
  defaultDate: Date;
  editingEvent?: CalendarEvent | null;
  lang: LangCode;
  hapticsEnabled: boolean;
  onSave: (ev: CalendarEvent, isEdit: boolean) => void;
  onClose: () => void;
}

const REPEAT_OPTIONS: { id: EventRepeat; label: string }[] = [
  { id: 'none', label: 'Sekali' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'monthly', label: 'Bulanan' },
  { id: 'selapan', label: 'Selapan (35 hari)' },
  { id: 'yearly', label: 'Tahunan' },
];

const EMOJI_ACCENTS = ['', '📌', '🎉', '🌙', '🕌', '💼', '👨‍👩‍👧', '🎂', '🌿'];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  defaultDate,
  editingEvent,
  lang,
  hapticsEnabled,
  onSave,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const isEdit = Boolean(editingEvent);
  const [quickInput, setQuickInput] = useState('');
  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [date, setDate] = useState(editingEvent?.date ?? formatDateKey(defaultDate));
  const [time, setTime] = useState(editingEvent?.time ?? '');
  const [category, setCategory] = useState<EventCategory>(editingEvent?.category ?? 'personal');
  const [repeat, setRepeat] = useState<EventRepeat>(editingEvent?.repeat ?? 'none');
  const [emoji, setEmoji] = useState<string>(editingEvent?.emoji ?? '');
  const [notes, setNotes] = useState(editingEvent?.notes ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleQuickParse = (value: string) => {
    setQuickInput(value);
    setErrorMsg(null);
    if (!value.trim()) return;
    const parsed = parseNaturalLanguageEvent(value, defaultDate);
    setTitle(parsed.title);
    setDate(parsed.date);
    setTime(parsed.time ?? '');
    setCategory(parsed.category);
    setRepeat(parsed.repeat);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim();
    if (!finalTitle) {
      setErrorMsg('Judul acara tidak boleh kosong.');
      return;
    }
    triggerHaptic('confirm', hapticsEnabled);
    onSave(
      {
        id: editingEvent?.id ?? `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: finalTitle,
        date,
        time: time || undefined,
        category,
        repeat,
        emoji: emoji || undefined,
        notes: notes.trim() || undefined,
      },
      isEdit
    );
    onClose();
  };

  return (
    <div
      className="t-sheet-backdrop floating-blur is-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? t.editEvent : t.addEvent}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="t-sheet-panel flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">
            {isEdit ? t.editEvent : t.addEvent}
          </h2>
          <button type="button" className="t-icon-btn" aria-label={t.cancel} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {!isEdit && (
          <div>
            <label
              htmlFor="nl-quick-add"
              className="block text-xs font-semibold mb-1.5"
              style={{ color: 'var(--t-on-surface-muted)' }}
            >
              Tambah Cepat Alami (Offline)
            </label>
            <input
              id="nl-quick-add"
              type="text"
              autoFocus
              className="t-input"
              placeholder={t.quickAddPlaceholder}
              value={quickInput}
              onChange={(e) => handleQuickParse(e.target.value)}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="ev-title"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--t-on-surface-muted)' }}
            >
              Judul Acara
            </label>
            <input
              id="ev-title"
              type="text"
              className="t-input"
              placeholder="Contoh: Rapat perencanaan"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
            />
            {errorMsg && (
              <p className="text-xs font-semibold mt-1" style={{ color: 'var(--t-holiday-ink)' }}>
                {errorMsg}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="ev-date"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--t-on-surface-muted)' }}
            >
              Tanggal
            </label>
            <input
              id="ev-date"
              type="date"
              required
              className="t-input tabular-nums"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="ev-time"
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--t-on-surface-muted)' }}
            >
              Jam (opsional)
            </label>
            <input
              id="ev-time"
              type="time"
              className="t-input tabular-nums"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
        </div>

        {/* Emoji / Accent chips */}
        <div>
          <span
            className="block text-xs font-semibold mb-2"
            style={{ color: 'var(--t-on-surface-muted)' }}
          >
            Aksen Emoji
          </span>
          <div className="flex flex-wrap gap-1.5">
            {EMOJI_ACCENTS.map((em) => (
              <button
                key={em || 'none'}
                type="button"
                className={`t-option-pill ${emoji === em ? 'is-active-tonal' : ''}`}
                style={{ minHeight: 38, minWidth: 42, padding: '4px 10px', fontSize: '0.9rem' }}
                onClick={() => setEmoji(em)}
              >
                {em || '—'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span
            className="block text-xs font-semibold mb-2"
            style={{ color: 'var(--t-on-surface-muted)' }}
          >
            Kategori
          </span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(EVENT_CATEGORY_META) as EventCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`t-option-pill ${category === cat ? 'is-active' : ''}`}
                style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.8rem' }}
                onClick={() => setCategory(cat)}
              >
                {EVENT_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span
            className="block text-xs font-semibold mb-2"
            style={{ color: 'var(--t-on-surface-muted)' }}
          >
            Pengulangan
          </span>
          <div className="flex flex-wrap gap-2">
            {REPEAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`t-option-pill ${repeat === opt.id ? 'is-active-tonal' : ''}`}
                style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.8rem' }}
                onClick={() => setRepeat(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="ev-notes"
            className="block text-xs font-semibold mb-1"
            style={{ color: 'var(--t-on-surface-muted)' }}
          >
            Catatan (opsional)
          </label>
          <input
            id="ev-notes"
            type="text"
            className="t-input"
            placeholder="Lokasi atau pengingat tambahan"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="t-option-pill" onClick={onClose}>
            {t.cancel}
          </button>
          <button type="submit" className="t-btn-primary">
            {t.save}
          </button>
        </div>
      </form>
    </div>
  );
};
