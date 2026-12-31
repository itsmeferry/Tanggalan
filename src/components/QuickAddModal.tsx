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
  lang: LangCode;
  hapticsEnabled: boolean;
  onSave: (ev: CalendarEvent) => void;
  onClose: () => void;
}

const REPEAT_OPTIONS: { id: EventRepeat; label: string }[] = [
  { id: 'none', label: 'Sekali' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'monthly', label: 'Bulanan' },
  { id: 'selapan', label: 'Selapan (35 hari)' },
  { id: 'yearly', label: 'Tahunan' },
];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  defaultDate,
  lang,
  hapticsEnabled,
  onSave,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const [quickInput, setQuickInput] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(formatDateKey(defaultDate));
  const [time, setTime] = useState('');
  const [category, setCategory] = useState<EventCategory>('personal');
  const [repeat, setRepeat] = useState<EventRepeat>('none');
  const [notes, setNotes] = useState('');

  const handleQuickParse = (value: string) => {
    setQuickInput(value);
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
    const finalTitle = title.trim() || quickInput.trim();
    if (!finalTitle) return;
    triggerHaptic('confirm', hapticsEnabled);
    onSave({
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: finalTitle,
      date,
      time: time || undefined,
      category,
      repeat,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="t-sheet-backdrop is-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t.addEvent}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="t-sheet-panel flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">{t.addEvent}</h2>
          <button type="button" className="t-icon-btn" aria-label={t.cancel} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Natural-Language Quick Add */}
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
              required
              className="t-input"
              placeholder="Contoh: Rapat perencanaan"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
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

        {/* Checklist-free borderless Category selector */}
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

        {/* Checklist-free Repeat selector (including Selapan 35 days) */}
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
