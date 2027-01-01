import React, { useMemo, useState } from 'react';
import { Bell, Check, Clock, MapPin, Menu, NotebookPen, Repeat, X } from 'lucide-react';
import { MONTH_NAMES, UI_TEXT, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { formatDateKey } from '../data/holidays';
import {
  calendarMeta,
  EVENT_CATEGORY_META,
  getEventsForDate,
  parseNaturalLanguageEvent,
  type CalendarEvent,
  type EventCategory,
  type EventRepeat,
} from '../lib/events';
import { triggerHaptic } from '../lib/haptics';
import { REMINDER_CUSTOM_OPTIONS, REMINDER_OPTIONS, eventReminders } from '../lib/notifications';

interface QuickAddModalProps {
  defaultDate: Date;
  editingEvent?: CalendarEvent | null;
  defaultCategory?: EventCategory;
  lang: LangCode;
  hapticsEnabled: boolean;
  /** Pengingat bawaan dari Setelan untuk acara baru (menit, null = tidak ada). */
  defaultReminderMinutes?: number | null;
  /** Visible events, for the dots on the week strip. */
  events?: CalendarEvent[];
  onSave: (ev: CalendarEvent, isEdit: boolean) => void;
  onClose: () => void;
}

const REPEAT_OPTIONS: { id: EventRepeat; label: string }[] = [
  { id: 'none', label: 'Tidak pernah' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'monthly', label: 'Bulanan' },
  { id: 'selapan', label: 'Selapan (35 hari)' },
  { id: 'yearly', label: 'Tahunan' },
];

const EMOJI_ACCENTS = ['', '📌', '🎉', '🌙', '🕌', '💼', '👨‍👩‍👧', '🎂', '🌿'];

const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  defaultDate,
  editingEvent,
  defaultCategory,
  lang,
  hapticsEnabled,
  defaultReminderMinutes = null,
  events = [],
  onSave,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const isEdit = Boolean(editingEvent);
  const [quickInput, setQuickInput] = useState('');
  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [date, setDate] = useState(editingEvent?.date ?? formatDateKey(defaultDate));
  const [time, setTime] = useState(editingEvent?.time ?? '');
  const [endTime, setEndTime] = useState(editingEvent?.endTime ?? '');
  const [category, setCategory] = useState<EventCategory>(editingEvent?.category ?? defaultCategory ?? 'personal');
  const [repeat, setRepeat] = useState<EventRepeat>(editingEvent?.repeat ?? 'none');
  const [emoji, setEmoji] = useState<string>(editingEvent?.emoji ?? '');
  const [location, setLocation] = useState(editingEvent?.location ?? '');
  const [reminders, setReminders] = useState<number[]>(() =>
    editingEvent
      ? eventReminders(editingEvent)
      : defaultReminderMinutes != null
        ? [defaultReminderMinutes]
        : []
  );
  const [showCustomReminders, setShowCustomReminders] = useState<boolean>(() =>
    (editingEvent ? eventReminders(editingEvent) : []).some(
      (m) => !REMINDER_OPTIONS.some((o) => o.minutes === m)
    )
  );
  const toggleReminder = (minutes: number) => {
    triggerHaptic('tick', hapticsEnabled);
    setReminders((prev) =>
      prev.includes(minutes) ? prev.filter((m) => m !== minutes) : [...prev, minutes].sort((a, b) => a - b)
    );
  };
  const [notes, setNotes] = useState(editingEvent?.notes ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allDay = time === '';

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, (m ?? 1) - 1, d ?? 1);
  }, [date]);

  // Monday-first week strip around the chosen date.
  const weekDays = useMemo(() => {
    const mondayOffset = (selectedDateObj.getDay() + 6) % 7;
    const monday = new Date(
      selectedDateObj.getFullYear(),
      selectedDateObj.getMonth(),
      selectedDateObj.getDate() - mondayOffset
    );
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return { date: dt, key: formatDateKey(dt) };
    });
  }, [selectedDateObj]);

  const monthTitle = MONTH_NAMES[lang][selectedDateObj.getMonth()];
  const startLabel = `${WEEKDAY_SHORT[lang][selectedDateObj.getDay()]}, ${selectedDateObj.getDate()} ${
    lang === 'en'
      ? MONTH_NAMES.en[selectedDateObj.getMonth()].slice(0, 3)
      : MONTH_SHORT_ID[selectedDateObj.getMonth()]
  }`;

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

  const toggleAllDay = () => {
    triggerHaptic('tick', hapticsEnabled);
    if (allDay) {
      setTime('19:00');
      setEndTime('21:00');
    } else {
      setTime('');
      setEndTime('');
    }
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
        endTime: time && endTime ? endTime : undefined,
        category,
        repeat,
        emoji: emoji || undefined,
        location: location.trim() || undefined,
        reminderMinutes: reminders.length > 0 ? reminders[0] : undefined,
        remindersMinutes: reminders.length > 0 ? reminders : undefined,
        notes: notes.trim() || undefined,
        completedDates: editingEvent?.completedDates,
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
      <form className="t-sheet-panel t-editor-panel" onSubmit={handleSubmit} noValidate>
        <div className="t-editor-top">
          <span className="t-editor-burger" aria-hidden="true">
            <Menu size={20} />
          </span>
          <h2>{monthTitle}</h2>
          <button type="button" className="t-editor-close" aria-label={t.cancel} onClick={onClose}>
            <X size={19} />
          </button>
        </div>

        <div className="t-editor-weekcard">
          <div className="t-weekday-row" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 0].map((dow, idx) => (
              <div key={idx} className={idx === 6 ? 'is-sunday' : undefined}>
                {WEEKDAY_SHORT[lang][dow].charAt(0)}
              </div>
            ))}
          </div>
          <div className="t-editor-week">
            {weekDays.map(({ date: dt, key }) => {
              const dayEvents = getEventsForDate(events, key);
              const isSel = key === date;
              return (
                <button
                  key={key}
                  type="button"
                  className={`t-editor-day${isSel ? ' is-selected' : ''}${
                    dt.getMonth() !== selectedDateObj.getMonth() ? ' is-outside' : ''
                  }`}
                  aria-label={`${dt.getDate()} ${MONTH_NAMES[lang][dt.getMonth()]}`}
                  aria-pressed={isSel}
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    setDate(key);
                  }}
                >
                  <span className="t-editor-daynum">{dt.getDate()}</span>
                  <span className="t-cell-dots" aria-hidden="true">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className="t-marker-dot"
                        style={{ backgroundColor: calendarMeta(ev.category).solid }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {!isEdit && (
          <input
            id="nl-quick-add"
            type="text"
            className="t-editor-quick"
            placeholder={t.quickAddPlaceholder}
            aria-label="Tambah cepat alami"
            value={quickInput}
            onChange={(e) => handleQuickParse(e.target.value)}
          />
        )}

        <input
          id="ev-title"
          type="text"
          className="t-editor-title"
          placeholder="Judul Acara"
          aria-label="Judul Acara"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
        />
        {errorMsg && <p className="t-editor-error">{errorMsg}</p>}

        <div className="t-editor-row">
          <span className="t-editor-label">
            <Clock size={17} aria-hidden="true" /> Seharian
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={allDay}
            aria-label="Seharian"
            className={`t-switch${allDay ? ' is-on' : ''}`}
            onClick={toggleAllDay}
          >
            <span className="t-switch-thumb" />
          </button>
        </div>

        <div className="t-editor-row">
          <label className="t-editor-label" htmlFor="ev-date">
            Mulai
          </label>
          <span className="t-editor-value">
            <span className="t-editor-datelabel">{startLabel}</span>
            <input
              id="ev-date"
              type="date"
              required
              className="t-editor-dateinput"
              aria-label="Tanggal mulai"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            {!allDay && (
              <input
                id="ev-time"
                type="time"
                className="t-editor-timeinput"
                aria-label="Jam mulai"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            )}
          </span>
        </div>

        {!allDay && (
          <div className="t-editor-row">
            <label className="t-editor-label" htmlFor="ev-end-time">
              Selesai
            </label>
            <input
              id="ev-end-time"
              type="time"
              className="t-editor-timeinput"
              aria-label="Jam selesai"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        )}

        <div className="t-editor-row">
          <label className="t-editor-label" htmlFor="ev-repeat">
            <Repeat size={16} aria-hidden="true" /> Ulangi
          </label>
          <select
            id="ev-repeat"
            className="t-editor-select"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as EventRepeat)}
          >
            {REPEAT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="t-editor-colors" role="radiogroup" aria-label="Kategori">
          {(Object.keys(EVENT_CATEGORY_META) as EventCategory[]).map((cat) => {
            const meta = EVENT_CATEGORY_META[cat];
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={meta.label}
                title={meta.label}
                className={`t-editor-colordot${active ? ' is-active' : ''}`}
                style={{ backgroundColor: meta.solid, color: meta.onSolid }}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  setCategory(cat);
                }}
              >
                {active && <Check size={14} strokeWidth={3} aria-hidden="true" />}
              </button>
            );
          })}
          <span className="t-editor-catlabel">{calendarMeta(category).label}</span>
        </div>

        <div className="t-editor-row">
          <label className="t-editor-label" htmlFor="ev-location">
            <MapPin size={16} aria-hidden="true" /> Lokasi
          </label>
          <input
            id="ev-location"
            type="text"
            className="t-editor-textinput"
            placeholder="Tambah lokasi"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        <div className="t-editor-reminders">
          <span className="t-editor-label">
            <Bell size={16} aria-hidden="true" /> Pengingat
          </span>
          <p className="t-editor-hint">
            {reminders.length === 0
              ? 'Belum ada pengingat. Ketuk pilihan di bawah, bisa lebih dari satu.'
              : `${reminders.length} pengingat aktif, bunyi sebelum acara dimulai.`}
            {allDay ? ' Acara seharian diingatkan dari jam 08.00.' : ''}
          </p>
          <div className="t-reminder-chips" role="group" aria-label="Pilihan pengingat">
            {REMINDER_OPTIONS.map((opt) => (
              <button
                key={opt.minutes}
                type="button"
                className={`t-reminder-chip${reminders.includes(opt.minutes) ? ' is-active' : ''}`}
                aria-pressed={reminders.includes(opt.minutes)}
                onClick={() => toggleReminder(opt.minutes)}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className={`t-reminder-chip${showCustomReminders ? ' is-active' : ''}`}
              aria-pressed={showCustomReminders}
              onClick={() => setShowCustomReminders((v) => !v)}
            >
              Khusus…
            </button>
          </div>
          {showCustomReminders && (
            <div className="t-reminder-chips" role="group" aria-label="Pengingat khusus">
              {REMINDER_CUSTOM_OPTIONS.map((opt) => (
                <button
                  key={opt.minutes}
                  type="button"
                  className={`t-reminder-chip${reminders.includes(opt.minutes) ? ' is-active' : ''}`}
                  aria-pressed={reminders.includes(opt.minutes)}
                  onClick={() => toggleReminder(opt.minutes)}
                >
                  {opt.label} sebelum
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="t-editor-row">
          <label className="t-editor-label" htmlFor="ev-notes">
            <NotebookPen size={16} aria-hidden="true" /> Catatan
          </label>
          <input
            id="ev-notes"
            type="text"
            className="t-editor-textinput"
            placeholder="Tambah catatan"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="t-editor-emoji" aria-label="Aksen emoji">
          {EMOJI_ACCENTS.map((em) => (
            <button
              key={em || 'none'}
              type="button"
              className={`t-editor-emojibtn${emoji === em ? ' is-active' : ''}`}
              aria-pressed={emoji === em}
              onClick={() => setEmoji(em)}
            >
              {em || '—'}
            </button>
          ))}
        </div>

        <div className="t-editor-actions">
          <button type="button" className="t-editor-cancel" onClick={onClose}>
            {t.cancel}
          </button>
          <button type="submit" className="t-editor-save">
            <Check size={17} strokeWidth={3} aria-hidden="true" /> Simpan
          </button>
        </div>
      </form>
    </div>
  );
};
