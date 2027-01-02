import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ClipboardPaste,
  Clock,
  Contact,
  Download,
  Eye,
  Globe,
  Link2,
  MapPin,
  NotebookPen,
  Paperclip,
  Plus,
  Repeat,
  Smile,
  Sticker,
  Tag,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { MONTH_NAMES, UI_TEXT, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import { formatDateKey, parseDateKey } from '../data/holidays';
import {
  CALENDAR_COLOR_OPTIONS,
  calendarMeta,
  detectMeetingProvider,
  EVENT_CATEGORY_META,
  isEmailAddress,
  loadRecentInvitees,
  meetingProviderLabel,
  normalizeMeetingUrl,
  rememberInvitees,
  shiftDateKey,
  type CalendarEvent,
  type EditScope,
  type EventAttachment,
  type EventCategory,
  type EventRepeat,
  type MeetingProvider,
} from '../lib/events';
import {
  attachmentRejectReason,
  deleteAttachmentBlob,
  downloadAttachmentSafe,
  openAttachmentSafe,
  storeAttachmentFile,
} from '../lib/attachments';
import { triggerHaptic } from '../lib/haptics';
import {
  REMINDER_CUSTOM_OPTIONS,
  REMINDER_OPTIONS,
  eventReminders,
  reminderLabel,
} from '../lib/notifications';
import { smartParseEventText, type SmartParseResult } from '../lib/smartParse';
import { getStickerById } from '../data/stickers';
import { StickerIcon, StickerPicker } from './StickerPicker';
import { EVENT_ACCENT_ICONS, EventAccentIcon } from './EventAccentIcon';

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
  const [stickerId, setStickerId] = useState<string | undefined>(editingEvent?.stickerId);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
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
  const [meetingProvider, setMeetingProvider] = useState<MeetingProvider | null>(() =>
    detectMeetingProvider(editingEvent?.conferenceUrl)
  );
  const [meetingDraft, setMeetingDraft] = useState<string>(editingEvent?.conferenceUrl ?? '');
  const [meetingError, setMeetingError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<EventAttachment[]>(
    editingEvent?.attachments ?? []
  );
  const [invitees, setInvitees] = useState<string[]>(editingEvent?.invitees ?? []);
  const [inviteeInput, setInviteeInput] = useState('');
  const [recentInvitees] = useState<string[]>(() => loadRecentInvitees());
  const [timezone, setTimezone] = useState(editingEvent?.timezone ?? defaultTimezone());
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [smartSuggestion, setSmartSuggestion] = useState<SmartParseResult | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteBoxText, setPasteBoxText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  // Isi berkas baru langsung masuk IndexedDB; bila editor dibatalkan, blob
  // baru dibuang lagi. Blob lama yang dihapus dari daftar baru benar-benar
  // dihapus sesudah Simpan (dan tidak pernah pada mode satu kejadian,
  // karena seri asal masih memakainya).
  const addedBlobIdsRef = useRef<string[]>([]);
  const removedBlobIdsRef = useRef<string[]>([]);
  const [storingFiles, setStoringFiles] = useState(false);

  const supportsContactPicker =
    typeof navigator !== 'undefined' &&
    typeof (navigator as Navigator & { contacts?: { select?: unknown } }).contacts?.select ===
      'function';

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

  const selectMeetingProvider = (provider: MeetingProvider) => {
    triggerHaptic('tick', hapticsEnabled);
    setMeetingError(null);
    if (meetingProvider === provider && provider !== 'jitsi') {
      setMeetingProvider(null);
      return;
    }
    setMeetingProvider(provider);
    if (provider === 'jitsi') {
      const url = `https://meet.jit.si/tanggalan-${eventIdRef.current}`;
      setConferenceUrl(url);
      setMeetingDraft(url);
    } else if (detectMeetingProvider(conferenceUrl) !== provider) {
      setMeetingDraft('');
    } else if (conferenceUrl) {
      setMeetingDraft(conferenceUrl);
    }
  };

  const applyMeetingDraft = (raw: string) => {
    setMeetingDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setConferenceUrl(undefined);
      setMeetingError(null);
      return;
    }
    const normalized = normalizeMeetingUrl(trimmed);
    if (!normalized) {
      setMeetingError('Gunakan tautan https:// yang valid (mis. meet.google.com/abc-defg-hij).');
      return;
    }
    setMeetingError(null);
    setConferenceUrl(normalized);
  };

  const clearMeeting = () => {
    triggerHaptic('tick', hapticsEnabled);
    setMeetingProvider(null);
    setConferenceUrl(undefined);
    setMeetingDraft('');
    setMeetingError(null);
  };

  const addInviteeToken = (raw: string) => {
    const clean = raw.trim().replace(/^,+|,+$/g, '');
    if (!clean) return;
    setInvitees((prev) =>
      prev.some((x) => x.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
  };

  const handleInviteeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (inviteeInput.trim()) {
        triggerHaptic('tick', hapticsEnabled);
        inviteeInput.split(',').forEach(addInviteeToken);
        setInviteeInput('');
      }
    }
  };

  const handlePickContacts = async () => {
    triggerHaptic('tick', hapticsEnabled);
    const nav = navigator as Navigator & {
      contacts?: {
        select?: (
          props: string[],
          opts?: { multiple?: boolean }
        ) => Promise<Array<{ name?: string[]; email?: string[] }>>;
      };
    };
    if (typeof nav.contacts?.select !== 'function') return;
    try {
      const picked = await nav.contacts.select(['name', 'email'], { multiple: true });
      const additions: string[] = [];
      for (const c of picked) {
        const email = c.email?.[0]?.trim();
        const name = c.name?.[0]?.trim();
        if (email) additions.push(email);
        else if (name) additions.push(name);
      }
      if (additions.length > 0) {
        additions.forEach(addInviteeToken);
      }
    } catch {
      setErrorMsg('Kontak tidak dapat dibuka. Ketik nama atau email secara manual.');
    }
  };

  const runSmartParse = (raw: string) => {
    const res = smartParseEventText(raw, parseDateKey(date));
    if (res?.hasSignal) {
      setSmartSuggestion(res);
      return true;
    }
    setSmartSuggestion(null);
    return false;
  };

  const handleSmartPasteButton = async () => {
    triggerHaptic('tick', hapticsEnabled);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip.trim()) {
          if (!runSmartParse(clip)) {
            setPasteBoxText(clip);
            setShowPasteBox(true);
            setErrorMsg('Belum ditemukan tanggal, jam, atau lokasi dari teks tempelan.');
          } else {
            setShowPasteBox(false);
          }
          return;
        }
      }
    } catch {
      // Jatuh ke kotak tempel manual di bawah
    }
    setShowPasteBox((v) => !v);
  };

  const applySmartSuggestion = () => {
    if (!smartSuggestion) return;
    triggerHaptic('confirm', hapticsEnabled);
    if (smartSuggestion.title) setTitle(smartSuggestion.title);
    if (smartSuggestion.date) {
      setDate(smartSuggestion.date);
      if (endDate < smartSuggestion.date) setEndDate(smartSuggestion.date);
    }
    if (smartSuggestion.time) {
      setAllDay(false);
      setTime(smartSuggestion.time);
      if (smartSuggestion.endTime) {
        setEndTime(smartSuggestion.endTime);
      } else {
        const [hh, mm] = smartSuggestion.time.split(':').map(Number);
        const endH = ((hh ?? 0) + 1) % 24;
        setEndTime(`${String(endH).padStart(2, '0')}:${String(mm ?? 0).padStart(2, '0')}`);
      }
    }
    if (smartSuggestion.location) setLocation(smartSuggestion.location);
    setSmartSuggestion(null);
    setShowPasteBox(false);
    setPasteBoxText('');
    setErrorMsg(null);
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
    const res =
      mode === 'open' ? await openAttachmentSafe(att) : await downloadAttachmentSafe(att);
    if (!res.ok) {
      setErrorMsg(
        res.message ??
          `Isi "${att.name}" tidak tersimpan di perangkat ini (hanya nama berkasnya).`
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
    let finalConferenceUrl = conferenceUrl;
    if (meetingDraft.trim()) {
      const normalized = normalizeMeetingUrl(meetingDraft);
      if (!normalized) {
        setMeetingError('Gunakan tautan https:// yang valid.');
        setErrorMsg('Tautan rapat tidak valid. Pastikan memakai https://.');
        return;
      }
      finalConferenceUrl = normalized;
    }
    triggerHaptic('confirm', hapticsEnabled);
    if (!occurrenceMode) {
      for (const id of removedBlobIdsRef.current) {
        void deleteAttachmentBlob(id).catch(() => undefined);
      }
    }
    removedBlobIdsRef.current = [];
    addedBlobIdsRef.current = [];
    const pendingTokens = inviteeInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedInvitees = [...invitees];
    for (const tok of pendingTokens) {
      if (!mergedInvitees.some((x) => x.toLowerCase() === tok.toLowerCase())) {
        mergedInvitees.push(tok);
      }
    }
    if (mergedInvitees.length > 0) {
      rememberInvitees(mergedInvitees);
    }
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
        stickerId,
        color,
        location: location.trim() || undefined,
        reminderMinutes: reminders.length > 0 ? reminders[0] : undefined,
        remindersMinutes: reminders.length > 0 ? reminders : undefined,
        notes: notes.trim() || undefined,
        conferenceUrl: finalConferenceUrl,
        attachments: attachments.length > 0 ? attachments : undefined,
        invitees: mergedInvitees.length > 0 ? mergedInvitees : undefined,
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
            {/* TGL-007: Pill Tempel & Isi Otomatis ringkas */}
            <div className="t-smart-bar">
              <button
                type="button"
                className="t-smart-pill"
                onClick={() => void handleSmartPasteButton()}
              >
                <ClipboardPaste size={14} aria-hidden="true" />
                Tempel &amp; Isi Otomatis
              </button>
              <button
                type="button"
                className={`t-smart-pill${stickerId || showStickerPicker ? ' is-active' : ''}`}
                aria-expanded={showStickerPicker}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  setShowStickerPicker((v) => !v);
                  setShowEmojiPicker(false);
                }}
              >
                {stickerId ? (
                  <StickerIcon stickerId={stickerId} size={16} badge />
                ) : (
                  <Sticker size={14} aria-hidden="true" />
                )}
                {stickerId ? getStickerById(stickerId)?.label ?? 'Stiker' : 'Stiker'}
              </button>
            </div>

            {showPasteBox && (
              <div className="t-smart-pastebox">
                <input
                  type="text"
                  className="t-editor-rowinput"
                  placeholder="Contoh: Rapat RT besok jam 19.30 di balai warga"
                  aria-label="Tempel teks jadwal"
                  value={pasteBoxText}
                  onChange={(e) => {
                    setPasteBoxText(e.target.value);
                    runSmartParse(e.target.value);
                  }}
                />
              </div>
            )}

            {smartSuggestion && (
              <div className="t-smart-preview" role="status" aria-live="polite">
                <CalendarPlus size={14} className="t-smart-icon" aria-hidden="true" />
                <span className="t-smart-summary">{smartSuggestion.summary}</span>
                <button
                  type="button"
                  className="t-smart-apply"
                  onClick={applySmartSuggestion}
                >
                  Terapkan
                </button>
                <button
                  type="button"
                  className="t-smart-dismiss"
                  aria-label="Tutup saran"
                  onClick={() => setSmartSuggestion(null)}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            )}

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
                onPaste={(e) => {
                  const pasted = e.clipboardData?.getData('text');
                  if (pasted && pasted.trim().length >= 5) {
                    runSmartParse(pasted);
                  }
                }}
              />
              <button
                type="button"
                className="t-editor-emojibtn-main"
                aria-label="Ikon acara"
                aria-expanded={showEmojiPicker}
                onClick={() => {
                  setShowEmojiPicker((v) => !v);
                  setShowStickerPicker(false);
                }}
              >
                {emoji ? <EventAccentIcon value={emoji} size={19} /> : <Smile size={20} aria-hidden="true" />}
              </button>
            </div>
            {errorMsg && <p className="t-editor-error">{errorMsg}</p>}
            {occurrenceMode && (
              <p className="t-scope-banner" role="note">
                Hanya kejadian ini yang diubah. Kejadian lain dalam seri tetap seperti semula.
              </p>
            )}

            {showStickerPicker && (
              <StickerPicker
                selectedId={stickerId}
                onSelect={(id) => {
                  triggerHaptic('tick', hapticsEnabled);
                  setStickerId(id);
                }}
              />
            )}

            {showEmojiPicker && (
              <div className="t-editor-picker t-icon-accent-picker" role="group" aria-label="Pilih ikon acara">
                <button
                  type="button"
                  className={`t-editor-pickbtn${emoji === '' ? ' is-active' : ''}`}
                  aria-label="Tanpa ikon"
                  onClick={() => setEmoji('')}
                >
                  <X size={16} aria-hidden="true" />
                </button>
                {EVENT_ACCENT_ICONS.map((opt) => {
                  const IconComp = opt.icon;
                  const active = emoji === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`t-editor-pickbtn${active ? ' is-active' : ''}`}
                      aria-label={opt.label}
                      aria-pressed={active}
                      onClick={() => {
                        triggerHaptic('tick', hapticsEnabled);
                        setEmoji(opt.id);
                      }}
                    >
                      <IconComp size={18} strokeWidth={2.1} aria-hidden={true} />
                    </button>
                  );
                })}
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
                        style={{
                          backgroundColor: hex,
                          '--dot-color': hex,
                        } as React.CSSProperties}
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
              <div className="t-editor-row is-meeting-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <Video size={18} />
                </span>
                <div className="t-meeting-block">
                  <span className="t-editor-rowvalue">
                    Tautan rapat
                    {conferenceUrl && (
                      <small className="t-editor-rowsub">
                        {meetingProviderLabel(detectMeetingProvider(conferenceUrl))} · {conferenceUrl}
                      </small>
                    )}
                  </span>
                  <div className="t-meeting-pills" role="group" aria-label="Pilih penyedia rapat">
                    {(
                      [
                        { id: 'meet', label: 'Google Meet' },
                        { id: 'zoom', label: 'Zoom' },
                        { id: 'jitsi', label: 'Jitsi' },
                        { id: 'other', label: 'Tautan Lain' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`t-reminder-chip${meetingProvider === opt.id ? ' is-active' : ''}`}
                        aria-pressed={meetingProvider === opt.id}
                        onClick={() => selectMeetingProvider(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                    {conferenceUrl && (
                      <button
                        type="button"
                        className="t-reminder-chip"
                        onClick={clearMeeting}
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  {meetingProvider && (
                    <div className="t-meeting-inputwrap">
                      <Link2 size={15} aria-hidden="true" />
                      <input
                        id="ev-meeting-url"
                        type="url"
                        inputMode="url"
                        className="t-editor-rowinput"
                        placeholder={
                          meetingProvider === 'meet'
                            ? 'meet.google.com/abc-defg-hij'
                            : meetingProvider === 'zoom'
                              ? 'zoom.us/j/123456789'
                              : meetingProvider === 'jitsi'
                                ? 'https://meet.jit.si/...'
                                : 'https://tautan-rapat.com/...'
                        }
                        aria-label="URL tautan rapat"
                        value={meetingDraft}
                        onChange={(e) => applyMeetingDraft(e.target.value)}
                      />
                    </div>
                  )}
                  {meetingError && <p className="t-editor-error">{meetingError}</p>}
                </div>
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

              <div className="t-editor-row is-invite-row">
                <span className="t-editor-icon" aria-hidden="true">
                  <UserPlus size={18} />
                </span>
                <div className="t-invite-block">
                  <div className="t-invite-inputrow">
                    <input
                      id="ev-invitees"
                      type="text"
                      className="t-editor-rowinput"
                      placeholder="Tambah nama atau email peserta"
                      aria-label="Tambah peserta undangan"
                      value={inviteeInput}
                      onChange={(e) => setInviteeInput(e.target.value)}
                      onKeyDown={handleInviteeKeyDown}
                    />
                    {inviteeInput.trim() && (
                      <button
                        type="button"
                        className="t-invite-addbtn"
                        aria-label="Tambah peserta"
                        onClick={() => {
                          triggerHaptic('tick', hapticsEnabled);
                          inviteeInput.split(',').forEach(addInviteeToken);
                          setInviteeInput('');
                        }}
                      >
                        <Plus size={15} aria-hidden="true" />
                      </button>
                    )}
                    {supportsContactPicker && (
                      <button
                        type="button"
                        className="t-invite-addbtn"
                        aria-label="Pilih dari kontak"
                        onClick={() => void handlePickContacts()}
                      >
                        <Contact size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {invitees.length > 0 && (
                    <div className="t-invite-chips" role="list" aria-label="Daftar peserta">
                      {invitees.map((person) => (
                        <span key={person} className="t-invite-chip" role="listitem">
                          <span className="t-invite-chiptext">{person}</span>
                          <button
                            type="button"
                            aria-label={`Hapus peserta ${person}`}
                            onClick={() => {
                              triggerHaptic('tick', hapticsEnabled);
                              setInvitees((prev) => prev.filter((p) => p !== person));
                            }}
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {recentInvitees.filter(
                    (r) => !invitees.some((p) => p.toLowerCase() === r.toLowerCase())
                  ).length > 0 && (
                    <div className="t-invite-recent">
                      {recentInvitees
                        .filter((r) => !invitees.some((p) => p.toLowerCase() === r.toLowerCase()))
                        .slice(0, 5)
                        .map((r) => (
                          <button
                            key={r}
                            type="button"
                            className="t-reminder-chip"
                            onClick={() => {
                              triggerHaptic('tick', hapticsEnabled);
                              addInviteeToken(r);
                            }}
                          >
                            + {r}
                          </button>
                        ))}
                    </div>
                  )}

                  {invitees.length > 0 && (
                    <p className="t-editor-hint">
                      {(() => {
                        const emails = invitees.filter(isEmailAddress);
                        const names = invitees.length - emails.length;
                        return [
                          emails.length > 0
                            ? `${emails.length} email siap dikirimi undangan .ics.`
                            : 'Belum ada alamat email valid.',
                          names > 0 ? `${names} nama disimpan sebagai catatan.` : '',
                        ]
                          .filter(Boolean)
                          .join(' ');
                      })()}
                    </p>
                  )}
                </div>
              </div>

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
