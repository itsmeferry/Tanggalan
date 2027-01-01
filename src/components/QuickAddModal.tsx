import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Globe,
  MapPin,
  NotebookPen,
  Paperclip,
  Repeat,
  Smile,
  Trash2,
  UserPlus,
  Video,
} from 'lucide-react';
import { MONTH_NAMES, UI_TEXT, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { formatDateKey } from '../data/holidays';
import {
  CALENDAR_COLOR_OPTIONS,
  calendarMeta,
  EVENT_CATEGORY_META,
  type CalendarEvent,
  type EventAttachment,
  type EventCategory,
  type EventRepeat,
} from '../lib/events';
import { triggerHaptic } from '../lib/haptics';
import {
  REMINDER_CUSTOM_OPTIONS,
  REMINDER_OPTIONS,
  eventReminders,
  reminderLabel,
} from '../lib/notifications';

interface QuickAddModalProps {
  defaultDate: Date;
  editingEvent?: CalendarEvent | null;
  defaultCategory?: EventCategory;
  lang: LangCode;
  hapticsEnabled: boolean;
  /** Pengingat bawaan dari Setelan untuk acara baru (menit, null = tidak ada). */
  defaultReminderMinutes?: number | null;
  onSave: (ev: CalendarEvent, isEdit: boolean) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const REPEAT_OPTIONS: { id: EventRepeat; label: string }[] = [
  { id: 'none', label: 'Jangan ulangi' },
  { id: 'daily', label: 'Setiap hari' },
  { id: 'weekly', label: 'Setiap minggu' },
  { id: 'monthly', label: 'Setiap bulan' },
  { id: 'yearly', label: 'Setiap tahun' },
  { id: 'selapan', label: 'Selapan (35 hari)' },
];

const EMOJI_ACCENTS = ['📌', '🎉', '🌙', '🕌', '💼', '👨‍👩‍👧', '🎂', '🌿', '⭐', '❤️'];

const TIMEZONES = [
  '(GMT+7) Waktu Indonesia Barat',
  '(GMT+8) Waktu Indonesia Tengah',
  '(GMT+9) Waktu Indonesia Timur',
];

function defaultTimezone(): string {
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  if (offsetHours === 8) return TIMEZONES[1];
  if (offsetHours === 9) return TIMEZONES[2];
  return TIMEZONES[0];
}

const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

function formatBytes(size?: number): string {
  if (!size) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Editor acara pola referensi Ferry: Judul + emoji + titik warna,
 * Semua hari, tanggal mulai → selesai + jam 18.00 → 19.00, Lokasi,
 * kalender, pengingat 10 menit sebelumnya, Jangan ulangi, Catatan,
 * Konferensi video, Lampiran, Undangan, zona waktu, Batal | Simpan.
 * Semua field tersimpan sebagai data acara lokal dan terlihat lagi
 * saat acara dibuka ulang.
 */
export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  defaultDate,
  editingEvent,
  defaultCategory,
  lang,
  hapticsEnabled,
  defaultReminderMinutes = null,
  onSave,
  onDelete,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const isEdit = Boolean(editingEvent);
  const eventIdRef = useRef(
    editingEvent?.id ?? `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );
  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [date, setDate] = useState(editingEvent?.date ?? formatDateKey(defaultDate));
  const [endDate, setEndDate] = useState(
    editingEvent?.endDate ?? editingEvent?.date ?? formatDateKey(defaultDate)
  );
  const [allDay, setAllDay] = useState(editingEvent ? !editingEvent.time : false);
  const [time, setTime] = useState(editingEvent?.time ?? '18:00');
  const [endTime, setEndTime] = useState(editingEvent?.endTime ?? '19:00');
  const [category, setCategory] = useState<EventCategory>(
    editingEvent?.category ?? defaultCategory ?? 'personal'
  );
  const [repeat, setRepeat] = useState<EventRepeat>(editingEvent?.repeat ?? 'none');
  const [emoji, setEmoji] = useState<string>(editingEvent?.emoji ?? '');
  const [color, setColor] = useState<string | undefined>(editingEvent?.color);
  const [location, setLocation] = useState(editingEvent?.location ?? '');
  const [reminders, setReminders] = useState<number[]>(() =>
    editingEvent
      ? eventReminders(editingEvent)
      : defaultReminderMinutes != null
        ? [defaultReminderMinutes]
        : [10]
  );
  const [showReminders, setShowReminders] = useState(false);
  const [showCustomReminders, setShowCustomReminders] = useState<boolean>(() =>
    (editingEvent ? eventReminders(editingEvent) : []).some(
      (m) => !REMINDER_OPTIONS.some((o) => o.minutes === m)
    )
  );
  const [notes, setNotes] = useState(editingEvent?.notes ?? '');
  const [conferenceUrl, setConferenceUrl] = useState<string | undefined>(
    editingEvent?.conferenceUrl
  );
  const [attachments, setAttachments] = useState<EventAttachment[]>(
    editingEvent?.attachments ?? []
  );
  const [inviteesText, setInviteesText] = useState((editingEvent?.invitees ?? []).join(', '));
  const [timezone, setTimezone] = useState(editingEvent?.timezone ?? defaultTimezone());
  const [picker, setPicker] = useState<'emoji' | 'color' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const effectiveColor = color ?? calendarMeta(category).solid;

  const reminderSummary =
    reminders.length === 0
      ? 'Tanpa pengingat'
      : reminders.length === 1
        ? reminderLabel(reminders[0])
        : `${reminders.length} pengingat · ${reminders.map((m) => reminderLabel(m)).join(', ')}`;

  const dateLabel = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
    return `${WEEKDAY_SHORT[lang][dt.getDay()]}, ${dt.getDate()} ${
      lang === 'en' ? MONTH_NAMES.en[dt.getMonth()].slice(0, 3) : MONTH_SHORT_ID[dt.getMonth()]
    }`;
  };

  const toggleReminder = (minutes: number) => {
    triggerHaptic('tick', hapticsEnabled);
    setReminders((prev) =>
      prev.includes(minutes)
        ? prev.filter((m) => m !== minutes)
        : [...prev, minutes].sort((a, b) => a - b)
    );
  };

  const toggleConference = () => {
    triggerHaptic('tick', hapticsEnabled);
    setConferenceUrl((prev) =>
      prev ? undefined : `https://meet.jit.si/tanggalan-${eventIdRef.current}`
    );
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: EventAttachment[] = Array.from(files).map((f) => ({
      name: f.name,
      size: f.size,
      type: f.type || undefined,
    }));
    setAttachments((prev) => [...prev, ...added]);
    triggerHaptic('tick', hapticsEnabled);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim();
    if (!finalTitle) {
      setErrorMsg('Judul acara tidak boleh kosong.');
      return;
    }
    if (endDate < date) {
      setErrorMsg('Tanggal selesai tidak boleh sebelum tanggal mulai.');
      return;
    }
    if (!allDay && endDate === date && endTime && endTime <= time) {
      setErrorMsg('Jam selesai harus setelah jam mulai.');
      return;
    }
    triggerHaptic('confirm', hapticsEnabled);
    const invitees = inviteesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSave(
      {
        id: eventIdRef.current,
        title: finalTitle,
        date,
        endDate: endDate > date ? endDate : undefined,
        time: allDay ? undefined : time,
        endTime: allDay ? undefined : endTime || undefined,
        category,
        repeat,
        emoji: emoji || undefined,
        color,
        location: location.trim() || undefined,
        reminderMinutes: reminders.length > 0 ? reminders[0] : undefined,
        remindersMinutes: reminders.length > 0 ? reminders : undefined,
        notes: notes.trim() || undefined,
        conferenceUrl,
        attachments: attachments.length > 0 ? attachments : undefined,
        invitees: invitees.length > 0 ? invitees : undefined,
        timezone,
        completedDates: editingEvent?.completedDates,
      },
      isEdit
    );
    onClose();
  };

  const categories = useMemo(() => Object.keys(EVENT_CATEGORY_META), []);

  return (
    <div
      className="t-sheet-backdrop is-modal t-editor-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? t.editEvent : t.addEvent}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="t-sheet-panel t-editor-panel" onSubmit={handleSubmit} noValidate>
        <div className="t-editor-grab" aria-hidden="true" />
        <div className="t-editor-scroll">
          <div className="t-editor-titlerow">
            <input
              id="ev-title"
              type="text"
              className="t-editor-title"
              placeholder="Judul"
              aria-label="Judul"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
            />
            <button
              type="button"
              className="t-editor-emojibtn-main"
              aria-label="Emoji acara"
              aria-expanded={picker === 'emoji'}
              onClick={() => setPicker(picker === 'emoji' ? null : 'emoji')}
            >
              {emoji || <Smile size={21} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="t-editor-colordot-main"
              aria-label="Warna acara"
              aria-expanded={picker === 'color'}
              style={{ backgroundColor: effectiveColor }}
              onClick={() => setPicker(picker === 'color' ? null : 'color')}
            />
          </div>
          {errorMsg && <p className="t-editor-error">{errorMsg}</p>}

          {picker === 'emoji' && (
            <div className="t-editor-picker" role="group" aria-label="Pilih emoji">
              <button
                type="button"
                className={`t-editor-pickbtn${emoji === '' ? ' is-active' : ''}`}
                onClick={() => setEmoji('')}
              >
                —
              </button>
              {EMOJI_ACCENTS.map((em) => (
                <button
                  key={em}
                  type="button"
                  className={`t-editor-pickbtn${emoji === em ? ' is-active' : ''}`}
                  aria-pressed={emoji === em}
                  onClick={() => setEmoji(em)}
                >
                  {em}
                </button>
              ))}
            </div>
          )}
          {picker === 'color' && (
            <div className="t-editor-picker" role="radiogroup" aria-label="Pilih warna acara">
              <button
                type="button"
                role="radio"
                aria-checked={color === undefined}
                className={`t-editor-pickbtn is-wide${color === undefined ? ' is-active' : ''}`}
                onClick={() => setColor(undefined)}
              >
                Ikut kalender
              </button>
              {CALENDAR_COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={`Warna ${c}`}
                  className={`t-editor-pickcolor${color === c ? ' is-active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                >
                  {color === c && <Check size={15} strokeWidth={3} color="#FFFFFF" aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}

          <div className="t-editor-group">
          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <Clock size={19} />
            </span>
            <span className="t-editor-rowlabel">Semua hari</span>
            <button
              type="button"
              role="switch"
              aria-checked={allDay}
              aria-label="Semua hari"
              className={`t-switch${allDay ? ' is-on' : ''}`}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                setAllDay((v) => !v);
              }}
            >
              <span className="t-switch-thumb" />
            </button>
          </div>

          <div className="t-editor-dtgrid">
            <label className="t-editor-dtpill">
              <span>{dateLabel(date)}</span>
              <input
                id="ev-date"
                type="date"
                required
                aria-label="Tanggal mulai"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
              />
            </label>
            <span className="t-editor-arrow" aria-hidden="true">→</span>
            <label className="t-editor-dtpill">
              <span>{dateLabel(endDate)}</span>
              <input
                id="ev-end-date"
                type="date"
                required
                aria-label="Tanggal selesai"
                value={endDate}
                min={date}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </label>
            <label className={`t-editor-dtpill${allDay ? ' is-dim' : ''}`}>
              <span>{time.replace(':', '.')}</span>
              <input
                id="ev-time"
                type="time"
                aria-label="Jam mulai"
                value={time}
                disabled={allDay}
                onChange={(e) => setTime(e.target.value)}
              />
            </label>
            <span className="t-editor-arrow" aria-hidden="true">→</span>
            <label className={`t-editor-dtpill${allDay ? ' is-dim' : ''}`}>
              <span>{endTime.replace(':', '.')}</span>
              <input
                id="ev-end-time"
                type="time"
                aria-label="Jam selesai"
                value={endTime}
                disabled={allDay}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </label>
          </div>
          </div>

          <div className="t-editor-group">
          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <MapPin size={19} />
            </span>
            <input
              id="ev-location"
              type="text"
              className="t-editor-rowinput"
              placeholder="Lokasi"
              aria-label="Lokasi"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <CalendarDays size={19} />
            </span>
            <span
              className="t-editor-caldot"
              style={{ backgroundColor: calendarMeta(category).solid }}
              aria-hidden="true"
            />
            <select
              id="ev-category"
              className="t-editor-rowselect"
              aria-label="Kalender"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {EVENT_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
            <ChevronDown size={17} className="t-editor-chevron" aria-hidden="true" />
          </div>

          <button
            type="button"
            className="t-editor-row is-button"
            aria-expanded={showReminders}
            onClick={() => setShowReminders((v) => !v)}
          >
            <span className="t-editor-icon" aria-hidden="true">
              <Bell size={19} />
            </span>
            <span className="t-editor-rowvalue">{reminderSummary}</span>
            <ChevronDown
              size={17}
              className={`t-editor-chevron${showReminders ? ' is-open' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showReminders && (
            <div className="t-editor-expand">
              <div className="t-reminder-chips" role="group" aria-label="Pilihan pengingat">
                {REMINDER_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    className={`t-reminder-chip${reminders.includes(opt.minutes) ? ' is-active' : ''}`}
                    aria-pressed={reminders.includes(opt.minutes)}
                    onClick={() => toggleReminder(opt.minutes)}
                  >
                    {opt.minutes === 0 ? opt.label : `${opt.label} sebelum`}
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
              <p className="t-editor-hint">
                Bisa lebih dari satu. {allDay ? 'Acara semua hari diingatkan dari jam 08.00.' : ''}
              </p>
            </div>
          )}

          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <Repeat size={19} />
            </span>
            <select
              id="ev-repeat"
              className={`t-editor-rowselect${repeat === 'none' ? ' is-muted' : ''}`}
              aria-label="Ulangi"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as EventRepeat)}
            >
              {REPEAT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown size={17} className="t-editor-chevron" aria-hidden="true" />
          </div>

          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <NotebookPen size={19} />
            </span>
            <input
              id="ev-notes"
              type="text"
              className="t-editor-rowinput"
              placeholder="Catatan"
              aria-label="Catatan"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          </div>

          <div className="t-editor-group">
          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <Video size={19} />
            </span>
            <span className="t-editor-rowvalue">
              Konferensi video
              {conferenceUrl && <small className="t-editor-rowsub">{conferenceUrl}</small>}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(conferenceUrl)}
              aria-label="Konferensi video"
              className={`t-switch${conferenceUrl ? ' is-on' : ''}`}
              onClick={toggleConference}
            >
              <span className="t-switch-thumb" />
            </button>
          </div>

          <button
            type="button"
            className="t-editor-row is-button"
            onClick={() => fileRef.current?.click()}
          >
            <span className="t-editor-icon" aria-hidden="true">
              <Paperclip size={19} />
            </span>
            <span className={`t-editor-rowvalue${attachments.length === 0 ? ' is-muted' : ''}`}>
              {attachments.length === 0
                ? 'Lampiran'
                : `Lampiran · ${attachments.length} berkas`}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            aria-label="Pilih berkas lampiran"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          {attachments.length > 0 && (
            <div className="t-editor-expand">
              {attachments.map((att, idx) => (
                <div key={`${att.name}-${idx}`} className="t-editor-attachrow">
                  <span className="t-editor-attachname">
                    {att.name}
                    {att.size ? <small>{formatBytes(att.size)}</small> : null}
                  </span>
                  <button
                    type="button"
                    className="t-editor-attachremove"
                    aria-label={`Hapus lampiran ${att.name}`}
                    onClick={() =>
                      setAttachments((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}
              <p className="t-editor-hint">
                Nama dan ukuran berkas tersimpan di acara ini; isi berkas tetap di perangkatmu.
              </p>
            </div>
          )}

          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <UserPlus size={19} />
            </span>
            <input
              id="ev-invitees"
              type="text"
              className="t-editor-rowinput"
              placeholder="Undangan"
              aria-label="Undangan, pisahkan dengan koma"
              value={inviteesText}
              onChange={(e) => setInviteesText(e.target.value)}
            />
          </div>

          <div className="t-editor-row">
            <span className="t-editor-icon" aria-hidden="true">
              <Globe size={19} />
            </span>
            <select
              id="ev-timezone"
              className="t-editor-rowselect"
              aria-label="Zona waktu"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            <ChevronDown size={17} className="t-editor-chevron" aria-hidden="true" />
          </div>
          </div>

          {isEdit && onDelete && (
            <div className="t-editor-group is-danger-group">
            <button
              type="button"
              className="t-editor-row is-button is-danger"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                onDelete(eventIdRef.current);
                onClose();
              }}
            >
              <span className="t-editor-icon" aria-hidden="true">
                <Trash2 size={19} />
              </span>
              <span className="t-editor-rowvalue">
                {confirmDelete ? 'Ketuk lagi untuk pindah ke Sampah' : 'Hapus acara'}
              </span>
            </button>
            </div>
          )}
        </div>

        <div className="t-editor-actions">
          <button type="button" className="t-editor-cancel" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="t-editor-save">
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
};
