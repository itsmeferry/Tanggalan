import React, { useEffect, useState } from 'react';
import {
  Bell,
  Download,
  Eye,
  Mail,
  MapPin,
  NotebookPen,
  Paperclip,
  Pencil,
  Repeat,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import {
  calendarMeta,
  handOffInvite,
  inviteeEmails,
  isRecurringEvent,
  repeatLabel,
  type CalendarEvent,
  type EventAttachment,
} from '../lib/events';
import { downloadAttachment, hasAttachmentBlob, openAttachment } from '../lib/attachments';
import { eventReminders, reminderLabel } from '../lib/notifications';

export interface EventDetailBodyProps {
  ev: CalendarEvent;
  /** Tanggal mulai kejadian yang sedang dilihat (untuk acara berulang). */
  occurrenceDateKey?: string;
  onEdit: (ev: CalendarEvent, occurrenceDateKey?: string) => void;
  onDelete: (id: string, occurrenceDateKey?: string) => void;
  onRemoveAttachment: (eventId: string, attachmentId: string | undefined) => void;
  onToast: (msg: string) => void;
  /** Dipanggil sesudah hapus terkonfirmasi (mis. menutup lembar detail). */
  onDeleted?: () => void;
}

function formatBytes(size?: number): string {
  if (!size) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Isi detail satu acara (poin 4): lokasi, pengingat, pengulangan, catatan,
 * konferensi, lampiran dengan isi berkas (buka/unduh/hapus), undangan email
 * .ics, ubah, dan hapus. Dipakai lembar detail ponsel dan panel hari desktop.
 */
export const EventDetailBody: React.FC<EventDetailBodyProps> = ({
  ev,
  occurrenceDateKey,
  onEdit,
  onDelete,
  onRemoveAttachment,
  onToast,
  onDeleted,
}) => {
  const [blobPresence, setBlobPresence] = useState<Record<string, boolean>>({});
  const [confirmRemoveAtt, setConfirmRemoveAtt] = useState<EventAttachment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);

  // Tombol Buka/Unduh hanya muncul bila isi berkas benar-benar ada di
  // perangkat ini; lampiran lama/impor hanya punya nama berkas.
  useEffect(() => {
    if (!ev.attachments?.length) return;
    let alive = true;
    void Promise.all(
      ev.attachments.map(
        async (att) => [att.id ?? att.name, await hasAttachmentBlob(att.id)] as const
      )
    ).then((entries) => {
      if (alive) setBlobPresence(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, [ev.attachments]);

  const reminders = eventReminders(ev);
  const emails = inviteeEmails(ev);
  const recurring = isRecurringEvent(ev);
  const rows: { icon: React.ReactNode; label: string; value: string }[] = [
    ...(ev.location ? [{ icon: <MapPin size={16} />, label: 'Lokasi', value: ev.location }] : []),
    {
      icon: <Bell size={16} />,
      label: 'Pengingat',
      value:
        reminders.length > 0
          ? reminders.map((m) => reminderLabel(m)).join(', ')
          : 'Tanpa pengingat',
    },
    ...(repeatLabel(ev)
      ? [{ icon: <Repeat size={16} />, label: 'Pengulangan', value: repeatLabel(ev)! }]
      : []),
    ...(ev.notes
      ? [{ icon: <NotebookPen size={16} />, label: 'Catatan', value: ev.notes }]
      : []),
    ...(ev.conferenceUrl
      ? [{ icon: <Video size={16} />, label: 'Konferensi video', value: ev.conferenceUrl }]
      : []),
  ];

  const handleInvite = async () => {
    if (sendingInvite) return;
    setSendingInvite(true);
    try {
      const result = await handOffInvite(ev, recurring ? occurrenceDateKey : undefined);
      if (result === 'shared') onToast('Pilih aplikasi email, lalu tekan Kirim sendiri');
      else if (result === 'downloaded-mailto') {
        onToast('Undangan .ics diunduh — lampirkan ke email, lalu tekan Kirim');
      } else if (result === 'no-email') {
        onToast('Tambahkan alamat email undangan dulu di Ubah acara');
      }
    } finally {
      setSendingInvite(false);
    }
  };

  const handleAttachmentAction = async (att: EventAttachment, mode: 'open' | 'download') => {
    const ok = mode === 'open' ? await openAttachment(att) : await downloadAttachment(att);
    if (!ok) onToast(`Isi "${att.name}" tidak tersimpan di perangkat ini`);
  };

  const doDelete = (occurrenceOnly: boolean) => {
    onDelete(ev.id, occurrenceOnly ? occurrenceDateKey : undefined);
    setConfirmDelete(false);
    onDeleted?.();
  };

  return (
    <div className="t-detail-body">
      {rows.map((row) => (
        <div key={row.label} className="t-detail-row">
          <span className="t-detail-icon" aria-hidden="true">
            {row.icon}
          </span>
          <span className="min-w-0">
            <small>{row.label}</small>
            <b>{row.value}</b>
          </span>
        </div>
      ))}

      {(ev.attachments?.length ?? 0) > 0 && (
        <div className="t-detail-row">
          <span className="t-detail-icon" aria-hidden="true">
            <Paperclip size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <small>Lampiran · {ev.attachments!.length} berkas</small>
            {ev.attachments!.map((att, idx) => {
              const hasBlob = blobPresence[att.id ?? att.name];
              return (
                <span key={`${att.id ?? att.name}-${idx}`} className="t-detail-attach">
                  <span className="min-w-0 flex-1">
                    <b>{att.name}</b>
                    <small>
                      {[
                        formatBytes(att.size),
                        hasBlob === false ? 'isi tidak tersimpan di perangkat ini' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  {hasBlob && (
                    <>
                      <button
                        type="button"
                        className="t-icon-btn"
                        style={{ minWidth: 34, minHeight: 34 }}
                        aria-label={`Buka lampiran ${att.name}`}
                        onClick={() => void handleAttachmentAction(att, 'open')}
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        className="t-icon-btn"
                        style={{ minWidth: 34, minHeight: 34 }}
                        aria-label={`Unduh lampiran ${att.name}`}
                        onClick={() => void handleAttachmentAction(att, 'download')}
                      >
                        <Download size={14} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="t-icon-btn"
                    style={{ minWidth: 34, minHeight: 34 }}
                    aria-label={`Hapus lampiran ${att.name}`}
                    onClick={() => setConfirmRemoveAtt(att)}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              );
            })}
          </span>
        </div>
      )}

      {(ev.invitees?.length ?? 0) > 0 && (
        <div className="t-detail-row">
          <span className="t-detail-icon" aria-hidden="true">
            <UserPlus size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <small>Undangan</small>
            <b>{ev.invitees!.join(', ')}</b>
            <small>
              {emails.length > 0
                ? 'Undangan .ics diserahkan ke aplikasi email kamu — kamu yang menekan Kirim.'
                : 'Belum ada alamat email, undangan belum bisa dikirim.'}
            </small>
            {emails.length > 0 && (
              <button
                type="button"
                className="t-option-pill is-active-tonal"
                style={{ fontSize: '0.8rem', padding: '8px 14px', marginTop: 8 }}
                disabled={sendingInvite}
                onClick={() => void handleInvite()}
              >
                <Mail size={15} />
                {sendingInvite
                  ? 'Menyiapkan undangan…'
                  : recurring
                    ? 'Kirim undangan kejadian ini (.ics)'
                    : 'Kirim undangan (.ics)'}
              </button>
            )}
          </span>
        </div>
      )}

      {confirmDelete ? (
        <div className="t-detail-confirm" role="alertdialog" aria-label="Konfirmasi hapus acara">
          <p>
            {recurring && occurrenceDateKey
              ? 'Acara ini berulang. Hapus kejadian ini saja, atau seluruh serinya ke Sampah?'
              : 'Pindah acara ini ke Sampah? Masih bisa dipulihkan selama 30 hari.'}
          </p>
          <div className="flex flex-col gap-2">
            {recurring && occurrenceDateKey && (
              <button type="button" className="t-btn-danger" onClick={() => doDelete(true)}>
                Hapus kejadian ini saja
              </button>
            )}
            <button type="button" className="t-btn-danger" onClick={() => doDelete(false)}>
              {recurring ? 'Hapus seluruh seri' : 'Hapus acara'}
            </button>
            <button
              type="button"
              className="t-option-pill"
              onClick={() => setConfirmDelete(false)}
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="t-option-pill is-active flex-1"
            style={{ fontSize: '0.82rem' }}
            onClick={() => onEdit(ev, occurrenceDateKey)}
          >
            <Pencil size={14} /> Ubah acara
          </button>
          <button
            type="button"
            className="t-option-pill flex-1"
            style={{ fontSize: '0.82rem' }}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={14} /> Hapus
          </button>
        </div>
      )}

      {confirmRemoveAtt && (
        <div className="t-detail-confirm" role="alertdialog" aria-label="Konfirmasi hapus lampiran">
          <p>
            Hapus lampiran "{confirmRemoveAtt.name}" dari acara ini beserta isi berkasnya di
            perangkat ini? Berkas aslinya di tempat lain tidak ikut terhapus.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="t-option-pill flex-1"
              onClick={() => setConfirmRemoveAtt(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className="t-btn-danger flex-1"
              onClick={() => {
                onRemoveAttachment(ev.id, confirmRemoveAtt.id);
                setConfirmRemoveAtt(null);
              }}
            >
              Hapus lampiran
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export interface EventDetailSheetProps extends EventDetailBodyProps {
  /** Label tanggal kejadian, mis. "Jumat, 8 Jan 2027 · 19.30". */
  whenLabel: string;
  onClose: () => void;
}

/** Lembar detail acara untuk ponsel: hero acara + isi detail poin 4. */
export const EventDetailSheet: React.FC<EventDetailSheetProps> = ({
  ev,
  whenLabel,
  onClose,
  ...bodyProps
}) => {
  const meta = calendarMeta(ev.category);
  return (
    <div
      className="t-sheet-backdrop is-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail acara ${ev.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="t-sheet-panel" style={{ maxWidth: 520 }}>
        <div
          className="t-detail-hero"
          style={{ backgroundColor: ev.color ?? meta.solid, color: '#FFFFFF' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="t-detail-when">{whenLabel}</p>
              <h3>
                {ev.emoji ? `${ev.emoji} ` : ''}
                {ev.title}
              </h3>
              <span className="t-detail-chip">{meta.label}</span>
              {repeatLabel(ev) && <span className="t-detail-chip">{repeatLabel(ev)}</span>}
            </div>
            <button
              type="button"
              className="t-detail-close"
              aria-label="Tutup detail"
              onClick={onClose}
            >
              <X size={17} />
            </button>
          </div>
        </div>
        <EventDetailBody ev={ev} {...bodyProps} onDeleted={onClose} />
      </div>
    </div>
  );
};
