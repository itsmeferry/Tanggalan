import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  Clock,
  Globe,
  MapPin,
  NotebookPen,
  Paperclip,
  Repeat,
  Smile,
  Tag,
  Download,
  Eye,
  Trash2,
  UserPlus,
  Video,
} from 'lucide-react';
import { MONTH_NAMES, UI_TEXT, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { formatDateKey, parseDateKey } from '../data/holidays';
import {
  CALENDAR_COLOR_OPTIONS,
  calendarMeta,
  EVENT_CATEGORY_META,
  isEmailAddress,
  shiftDateKey,
  type CalendarEvent,
  type EditScope,
  type EventAttachment,
  type EventCategory,
  type EventRepeat,
} from '../lib/events';
import {
  attachmentRejectReason,
  deleteAttachmentBlob,
  downloadAttachment,
  openAttachment,
  storeAttachmentFile,
} from '../lib/attachments';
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
  /** 'occurrence' = hanya kejadian pada occurrenceDateKey yang diubah (seri utuh). */
  editScope?: EditScope;
  occurrenceDateKey?: string;
  defaultCategory?: EventCategory;
  lang: LangCode;
  hapticsEnabled: boolean;
  /** Pengingat bawaan dari Setelan untuk acara baru (menit, null = tidak ada). */
  defaultReminderMinutes?: number | null;
  onSave: (ev: CalendarEvent, isEdit: boolean) => void;
  /** occurrenceDateKey terisi = hapus kejadian itu saja (EXDATE), bukan seri. */
  onDelete?: (id: string, occurrenceDateKey?: string) => void;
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
 * Clean Add/Edit Event Sheet (TGL-037):
 * - Top 7-day compact week strip with active accent pill
 * - Large borderless title input + optional emoji button
 * - Clean inline rows (Semua hari, Mulai, Selesai, Ulangi)
 * - 1-tap horizontal color dot row (no border, no ring, ZERO checkmark; active expands to capsule)
 * - Location, reminder, notes, conference, attachments, invitees, timezone
 * - Floating Batal / Simpan pills (ZERO checkmark) over 3-stop edge fade
 */
export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  defaultDate,
  editingEvent,
  editScope = 'series',
  occurrenceDateKey,
  defaultCategory,
  lang,
  hapticsEnabled,
  defaultReminderMinutes = 15,
  onSave,
  onDelete,
  onClose,
}) => {
  const t = UI_TEXT[lang];
  const isEdit = Boolean(editingEvent);
  const eventIdRef = useRef(
    editingEvent?.id ?? `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );
  const occurrenceMode = Boolean(editingEvent && editScope === 'occurrence' && occurrenceDateKey);
  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [date, setDate] = useState(
    occurrenceMode ? occurrenceDateKey! : editingEvent?.date ?? formatDateKey(defaultDate)
  );
  const [endDate, setEndDate] = useState(() => {
    if (occurrenceMode && editingEvent) {
      const span =
        editingEvent.endDate && editingEvent.endDate > editingEvent.date
          ? Math.round(
              (new Date(`${editingEvent.endDate}T00:00:00Z`).getTime() -
                new Date(`${editingEvent.date}T00:00:00Z`).getTime()) /
                86400000
            )
          : 0;
      return shiftDateKey(occurrenceDateKey!, span);
    }
    return editingEvent?.endDate ?? editingEvent?.date ?? formatDateKey(defaultDate);
  });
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
        : [15]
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
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Isi berkas baru langsung masuk IndexedDB; bila editor dibatalkan, blob
  // baru dibuang lagi. Blob lama yang dihapus dari daftar baru benar-benar
  // dihapus sesudah Simpan (dan tidak pernah pada mode satu kejadian,
  // karena seri asal masih memakainya).
  const addedBlobIdsRef = useRef<string[]>([]);
  const removedBlobIdsRef = useRef<string[]>([]);
  const [storingFiles, setStoringFiles] = useState(false);

  const effectiveColor = (color ?? calendarMeta(category).solid).toLowerCase();

  const weekStrip = useMemo(() => {
    const anchor = parseDateKey(date);
    const dayOfWeek = anchor.getDay(); // 0 = Sun
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return {
        date: d,
        key: formatDateKey(d),
        label: WEEKDAY_SHORT[lang][d.getDay()],
        num: d.getDate(),
      };
    });
  }, [date, lang]);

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

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || storingFiles) return;
    setStoringFiles(true);
    const problems: string[] = [];
    let count = attachments.length;
    for (const file of Array.from(files)) {
      const reason = attachmentRejectReason(file, count);
      if (reason) {
        problems.push(reason);
        continue;
      }
      try {
        const stored = await storeAttachmentFile(file);
        if (stored.id) addedBlobIdsRef.current.push(stored.id);
        setAttachments((prev) => [...prev, stored]);
        count++;
      } catch {
        problems.push(`"${file.name}" gagal disimpan di perangkat ini.`);
      }
    }
    setStoringFiles(false);
    if (problems.length > 0) setErrorMsg(problems.join(' '));
    triggerHaptic('tick', hapticsEnabled);
  };

  const removeAttachment = (idx: number) => {
    const att = attachments[idx];
    if (att?.id) {
      if (addedBlobIdsRef.current.includes(att.id)) {
        addedBlobIdsRef.current = addedBlobIdsRef.current.filter((id) => id !== att.id);
        void deleteAttachmentBlob(att.id).catch(() => undefined);
      } else if (!occurrenceMode) {
        removedBlobIdsRef.current.push(att.id);
      }
    }
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const openOrDownload = async (att: EventAttachment, mode: 'open' | 'download') => {
    const ok = mode === 'open' ? await openAttachment(att) : await downloadAttachment(att);
    if (!ok) {
      setErrorMsg(
        mode === 'open'
          ? `Isi "${att.name}" tidak tersimpan di perangkat ini atau penampil diblokir. Coba Unduh.`
          : `Isi "${att.name}" tidak tersimpan di perangkat ini (hanya nama berkasnya).`
      );
    }
  };

  /** Batal/tutup tanpa simpan: buang blob yang baru ditambah sesi ini. */
  const handleClose = () => {
    for (const id of addedBlobIdsRef.current) {
      void deleteAttachmentBlob(id).catch(() => undefined);
    }
    addedBlobIdsRef.current = [];
    onClose();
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
    if (!occurrenceMode) {
      for (const id of removedBlobIdsRef.current) {
        void deleteAttachmentBlob(id).catch(() => undefined);
      }
    }
    removedBlobIdsRef.current = [];
    addedBlobIdsRef.current = [];
    const invitees = inviteesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onSave(
      {
        // Field yang tidak dikenal editor (uid/source/externalId/recurrence/
        // field masa depan) dipertahankan; field di bawah menimpa yang diedit.
        ...(editingEvent ?? {}),
        id: eventIdRef.current,
        title: finalTitle,
        date,
        endDate: endDate > date ? endDate : undefined,
        time: allDay ? undefined : time,
        endTime: allDay ? undefined : endTime || undefined,
        category,
        repeat: occurrenceMode ? 'none' : repeat,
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

  const selectStartDate = (newKey: string) => {
    triggerHaptic('tick', hapticsEnabled);
    setDate(newKey);
    if (endDate < newKey) setEndDate(newKey);
  };

  return (
    <div
      className="t-sheet-backdrop is-modal t-editor-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? t.editEvent : t.addEvent}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <form className="t-sheet-panel t-editor-panel" onSubmit={handleSubmit} noValidate>
        <div className="t-editor-grab" aria-hidden="true" />

        {/* Compact 7-day header strip */}
        <div className="t-editor-weekstrip" role="radiogroup" aria-label="Pilih tanggal acara">
          {weekStrip.map((item) => {
            const active = item.key === date;
            return (
              <button
                key={item.key}
                type="button"
                role="radio"
                aria-checked={active}
                className={`t-editor-weekday${active ? ' is-selected' : ''}`}
                onClick={() => selectStartDate(item.key)}
              >
                <span className="t-editor-weekday-lbl">{item.label}</span>
                <span className="t-editor-weekday-num">{item.num}</span>
              </button>
            );
          })}
        </div>

        <div className="t-editor-scroll-wrap">
          <div className="t-editor-top-fade" aria-hidden="true" />
          <div className="t-editor-scroll">
            <div className="t-editor-titlerow">
              <input
                id="ev-title"
                type="text"
                className="t-editor-title"
                placeholder="Judul acara"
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
                aria-expanded={showEmojiPicker}
                onClick={() => setShowEmojiPicker((v) => !v)}
              >
                {emoji || <Smile size={20} aria-hidden="true" />}
              </button>
            </div>
            {errorMsg && <p className="t-editor-error">{errorMsg}</p>}
            {occurrenceMode && (
              <p className="t-scope-banner" role="note">
                Hanya kejadian ini yang diubah. Kejadian lain dalam seri tetap seperti semula.
              </p>
            )}

            {showEmojiPicker && (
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

            {/* Schedule group: Semua hari, Mulai, Selesai, Ulangi */}
            <div className="t-editor-group">
              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <Clock size={18} />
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

              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <CalendarDays size={18} />
                </span>
                <span className="t-editor-rowlabel">Mulai</span>
                <div className="t-editor-inline-dt">
                  <label className="t-editor-inline-chip">
                    <span>{dateLabel(date)}</span>
                    <input
                      id="ev-date"
                      type="date"
                      required
                      aria-label="Tanggal mulai"
                      value={date}
                      onChange={(e) => selectStartDate(e.target.value)}
                    />
                  </label>
                  {!allDay && (
                    <label className="t-editor-inline-chip is-time">
                      <span>{time.replace(':', '.')}</span>
                      <input
                        id="ev-time"
                        type="time"
                        aria-label="Jam mulai"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="t-editor-row">
                <span className="t-editor-icon is-spacer" aria-hidden="true" />
                <span className="t-editor-rowlabel">Selesai</span>
                <div className="t-editor-inline-dt">
                  <label className="t-editor-inline-chip">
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
                  {!allDay && (
                    <label className="t-editor-inline-chip is-time">
                      <span>{endTime.replace(':', '.')}</span>
                      <input
                        id="ev-end-time"
                        type="time"
                        aria-label="Jam selesai"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <Repeat size={18} />
                </span>
                <span className="t-editor-rowlabel">Ulangi</span>
                {occurrenceMode ? (
                  <span className="t-editor-rowvalue is-muted">Tidak berulang (kejadian ini saja)</span>
                ) : (
                <div className="t-editor-select-wrap">
                  <select
                    id="ev-repeat"
                    className={`t-editor-rowselect is-right${repeat === 'none' ? ' is-muted' : ''}`}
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
                  <ChevronDown size={15} className="t-editor-chevron" aria-hidden="true" />
                </div>
                )}
              </div>
            </div>

            {/* 1-tap Color capsule row (NO border, NO ring, ZERO checkmark) + Kalender */}
            <div className="t-editor-group">
              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <Tag size={18} />
                </span>
                <div className="t-color-capsules" role="radiogroup" aria-label="Pilih warna acara">
                  {CALENDAR_COLOR_OPTIONS.map((hex) => {
                    const active = effectiveColor === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`Warna ${hex}`}
                        className={`t-color-cap${active ? ' is-active' : ''}`}
                        style={{ backgroundColor: hex }}
                        onClick={() => {
                          triggerHaptic('tick', hapticsEnabled);
                          setColor(hex);
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="t-editor-row">
                <span className="t-editor-icon is-spacer" aria-hidden="true" />
                <span className="t-editor-rowlabel">Kalender</span>
                <div className="t-editor-select-wrap">
                  <select
                    id="ev-category"
                    className="t-editor-rowselect is-right"
                    aria-label="Kalender"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setColor(undefined);
                    }}
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {EVENT_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="t-editor-chevron" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* Primary Details: Lokasi, Pengingat, Catatan */}
            <div className="t-editor-group">
              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <MapPin size={18} />
                </span>
                <input
                  id="ev-location"
                  type="text"
                  className="t-editor-rowinput"
                  placeholder="Tambah lokasi"
                  aria-label="Lokasi"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="t-editor-row is-button"
                aria-expanded={showReminders}
                onClick={() => setShowReminders((v) => !v)}
              >
                <span className="t-editor-icon" aria-hidden="true">
                  <Bell size={18} />
                </span>
                <span className="t-editor-rowvalue">{reminderSummary}</span>
                <ChevronDown
                  size={16}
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
                  <NotebookPen size={18} />
                </span>
                <input
                  id="ev-notes"
                  type="text"
                  className="t-editor-rowinput"
                  placeholder="Tambah catatan"
                  aria-label="Catatan"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Secondary Details: Konferensi video, Lampiran, Undangan, Zona waktu */}
            <div className="t-editor-group">
              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <Video size={18} />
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
                  <Paperclip size={18} />
                </span>
                <span className={`t-editor-rowvalue${attachments.length === 0 ? ' is-muted' : ''}`}>
                  {storingFiles
                    ? 'Menyimpan berkas…'
                    : attachments.length === 0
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
                    <div key={`${att.id ?? att.name}-${idx}`} className="t-editor-attachrow">
                      <span className="t-editor-attachname">
                        {att.name}
                        {att.size ? <small>{formatBytes(att.size)}</small> : null}
                      </span>
                      <button
                        type="button"
                        className="t-editor-attachremove"
                        aria-label={`Buka lampiran ${att.name}`}
                        onClick={() => void openOrDownload(att, 'open')}
                      >
                        <Eye size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="t-editor-attachremove"
                        aria-label={`Unduh lampiran ${att.name}`}
                        onClick={() => void openOrDownload(att, 'download')}
                      >
                        <Download size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="t-editor-attachremove"
                        aria-label={`Hapus lampiran ${att.name}`}
                        onClick={() => removeAttachment(idx)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <p className="t-editor-hint">
                    Isi berkas tersimpan di perangkat ini dan bisa dibuka/diunduh dari sini.
                    Lampiran lama atau hasil impor mungkin hanya berisi nama berkas.
                  </p>
                </div>
              )}

              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <UserPlus size={18} />
                </span>
                <input
                  id="ev-invitees"
                  type="text"
                  className="t-editor-rowinput"
                  placeholder="Undangan (email, pisahkan koma)"
                  aria-label="Undangan, alamat email pisahkan dengan koma"
                  value={inviteesText}
                  onChange={(e) => setInviteesText(e.target.value)}
                />
              </div>

              {inviteesText.trim() !== '' && (
                <div className="t-editor-expand">
                  <p className="t-editor-hint">
                    {(() => {
                      const parts = inviteesText.split(',').map((x) => x.trim()).filter(Boolean);
                      const emails = parts.filter(isEmailAddress);
                      const names = parts.length - emails.length;
                      return [
                        emails.length > 0
                          ? `${emails.length} alamat email bisa dikirimi undangan .ics dari detail acara.`
                          : 'Belum ada alamat email yang valid.',
                        names > 0 ? `${names} nama tanpa email hanya tersimpan sebagai catatan.` : '',
                        'Tanggalan tidak mengirim email sendiri — kamu yang menekan Kirim di aplikasi email.',
                      ]
                        .filter(Boolean)
                        .join(' ');
                    })()}
                  </p>
                </div>
              )}

              <div className="t-editor-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <Globe size={18} />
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
                <ChevronDown size={15} className="t-editor-chevron" aria-hidden="true" />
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
                    for (const blobId of addedBlobIdsRef.current) {
                      void deleteAttachmentBlob(blobId).catch(() => undefined);
                    }
                    addedBlobIdsRef.current = [];
                    onDelete(
                      eventIdRef.current,
                      occurrenceMode ? occurrenceDateKey : undefined
                    );
                    onClose();
                  }}
                >
                  <span className="t-editor-icon" aria-hidden="true">
                    <Trash2 size={18} />
                  </span>
                  <span className="t-editor-rowvalue">
                    {occurrenceMode
                      ? confirmDelete
                        ? 'Ketuk lagi untuk menghapus kejadian ini saja'
                        : 'Hapus kejadian ini saja'
                      : confirmDelete
                        ? 'Ketuk lagi untuk pindah ke Sampah'
                        : 'Hapus acara'}
                  </span>
                </button>
              </div>
            )}
          </div>
          <div className="t-editor-bottom-fade" aria-hidden="true" />
        </div>

        <div className="t-editor-actions">
          <button type="button" className="t-editor-cancel" onClick={handleClose}>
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
