import React from 'react';
import {
  Check,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { StaggeredMenuIcon } from './StaggeredMenuIcon';
import {
  CALENDAR_COLOR_OPTIONS,
  calendarMeta,
  groupTrashByDaysRemaining,
  type CalendarEvent,
  type LocalCalendar,
} from '../lib/events';
import { triggerHaptic } from '../lib/haptics';
import { EventAccentIcon } from './EventAccentIcon';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function eventSubtitle(ev: CalendarEvent): string {
  const [y, m, d] = ev.date.split('-').map(Number);
  const datePart = `${d} ${MONTH_SHORT[m - 1]} ${y}`;
  const timePart = ev.time
    ? `, ${ev.time.replace(':', '.')}${ev.endTime ? ` - ${ev.endTime.replace(':', '.')}` : ''}`
    : ', Seharian';
  return `${datePart}${timePart}${ev.location ? `  ${ev.location}` : ''}`;
}

interface ConfirmState {
  title: string;
  body: string;
  actionLabel: string;
  onConfirm: () => void;
}

const ConfirmSheet: React.FC<{ confirm: ConfirmState; onCancel: () => void }> = ({
  confirm,
  onCancel,
}) => (
  <div
    className="t-confirm-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label={confirm.title}
    onClick={(e) => {
      if (e.target === e.currentTarget) onCancel();
    }}
  >
    <div className="t-confirm-card">
      <h2>{confirm.title}</h2>
      <p>{confirm.body}</p>
      <div className="t-confirm-actions">
        <button type="button" className="t-confirm-cancel" onClick={onCancel}>
          Batal
        </button>
        <button
          type="button"
          className="t-confirm-danger"
          onClick={() => {
            confirm.onConfirm();
            onCancel();
          }}
        >
          {confirm.actionLabel}
        </button>
      </div>
    </div>
  </div>
);

/* ================================ Sampah ================================ */

interface TrashViewProps {
  trash: CalendarEvent[];
  hapticsEnabled: boolean;
  onOpenDrawer: () => void;
  onRestore: (ids: string[]) => void;
  onDeleteForever: (ids: string[]) => void;
  onEmptyTrash: () => void;
}

/**
 * Sampah mengikuti pola referensi Ferry: hamburger + judul besar + subjudul
 * jumlah peristiwa + Edit + overflow, catatan 30 hari, kelompok
 * "N hari lagi dihapus" di luar kartu, kartu besar membulat berisi baris
 * jam + bar vertikal warna kalender + judul + subjudul. Disesuaikan ke
 * tema Tanggalan terang/gelap, borderless, tanpa garis pembatas.
 */
export const TrashView: React.FC<TrashViewProps> = ({
  trash,
  hapticsEnabled,
  onOpenDrawer,
  onRestore,
  onDeleteForever,
  onEmptyTrash,
}) => {
  const [editMode, setEditMode] = React.useState(false);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [overflowOpen, setOverflowOpen] = React.useState(false);
  const [confirm, setConfirm] = React.useState<ConfirmState | null>(null);
  const groups = React.useMemo(() => groupTrashByDaysRemaining(trash), [trash]);

  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exitEdit = () => {
    setEditMode(false);
    setSelected(new Set());
  };

  return (
    <section className="t-trash" aria-label="Sampah">
      <header className="t-trash-head">
        <button
          type="button"
          className="t-trash-iconbtn"
          aria-label="Buka menu"
          onClick={() => {
            triggerHaptic('tick', hapticsEnabled);
            onOpenDrawer();
          }}
        >
          <StaggeredMenuIcon size={22} />
        </button>
        <div className="t-trash-titlewrap">
          <h1>Sampah</h1>
          <p>{trash.length} peristiwa</p>
        </div>
        {trash.length > 0 && (
          <button
            type="button"
            className="t-trash-edit"
            aria-pressed={editMode}
            onClick={() => {
              triggerHaptic('tick', hapticsEnabled);
              if (editMode) exitEdit();
              else setEditMode(true);
            }}
          >
            {editMode ? 'Selesai' : 'Edit'}
          </button>
        )}
        <div className="t-trash-overflow-wrap">
          <button
            type="button"
            className="t-trash-iconbtn"
            aria-label="Pilihan lain"
            aria-expanded={overflowOpen}
            onClick={() => setOverflowOpen((v) => !v)}
          >
            <MoreVertical size={24} />
          </button>
          {overflowOpen && (
            <div className="t-trash-overflow" role="menu">
              <button
                type="button"
                role="menuitem"
                disabled={trash.length === 0}
                onClick={() => {
                  setOverflowOpen(false);
                  setConfirm({
                    title: 'Kosongkan sampah?',
                    body: `${trash.length} peristiwa akan dihapus permanen dan pengingatnya dibatalkan. Tindakan ini tidak bisa dibatalkan.`,
                    actionLabel: 'Kosongkan',
                    onConfirm: onEmptyTrash,
                  });
                }}
              >
                Kosongkan sampah
              </button>
            </div>
          )}
        </div>
      </header>

      <p className="t-trash-note">
        Acara di Sampah akan dihapus secara permanen setelah 30 hari.
      </p>

      {trash.length === 0 ? (
        <div className="t-trash-empty">
          <span className="t-trash-empty-icon" aria-hidden="true">
            <Trash2 size={30} />
          </span>
          <h2>Sampah kosong</h2>
          <p>Acara yang kamu hapus akan singgah di sini selama 30 hari sebelum hilang permanen.</p>
        </div>
      ) : (
        groups.map((group) => (
          <React.Fragment key={group.daysRemaining}>
            <h2 className="t-trash-group-label">
              {group.daysRemaining} hari lagi dihapus
            </h2>
            <div className="t-trash-card">
              {group.events.map((ev) => {
                const meta = calendarMeta(ev.category);
                const isSelected = selected.has(ev.id);
                const expanded = expandedId === ev.id && !editMode;
                return (
                  <div key={ev.id} className="t-trash-rowwrap">
                    <button
                      type="button"
                      className={`t-trash-row${isSelected ? ' is-selected' : ''}`}
                      aria-pressed={editMode ? isSelected : undefined}
                      onClick={() => {
                        triggerHaptic('tick', hapticsEnabled);
                        if (editMode) toggleSelect(ev.id);
                        else setExpandedId(expanded ? null : ev.id);
                      }}
                    >
                      {editMode && (
                        <span
                          className="t-trash-check"
                          style={
                            isSelected
                              ? { backgroundColor: 'var(--t-card-accent, #4F6DF5)', color: '#FFFFFF' }
                              : undefined
                          }
                          aria-hidden="true"
                        >
                          {isSelected && <Check size={15} strokeWidth={3.2} />}
                        </span>
                      )}
                      <span className="t-trash-time">{ev.time ?? 'Seharian'}</span>
                      <span
                        className="t-trash-bar"
                        style={{ backgroundColor: meta.solid }}
                        aria-hidden="true"
                      />
                      <span className="t-trash-rowmain">
                        <span className="t-trash-rowtitle">
                          <EventAccentIcon value={ev.emoji} size={13} />
                          {ev.title}
                        </span>
                        <span className="t-trash-rowsub">{eventSubtitle(ev)}</span>
                      </span>
                    </button>
                    {expanded && (
                      <div className="t-trash-actions">
                        <button
                          type="button"
                          className="t-trash-restore"
                          onClick={() => onRestore([ev.id])}
                        >
                          <RotateCcw size={17} /> Pulihkan
                        </button>
                        <button
                          type="button"
                          className="t-trash-delete"
                          onClick={() =>
                            setConfirm({
                              title: 'Hapus permanen?',
                              body: `"${ev.title}" akan hilang selamanya dan pengingatnya dibatalkan.`,
                              actionLabel: 'Hapus permanen',
                              onConfirm: () => onDeleteForever([ev.id]),
                            })
                          }
                        >
                          <Trash2 size={17} /> Hapus permanen
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </React.Fragment>
        ))
      )}

      {editMode && trash.length > 0 && (
        <div className="t-trash-editbar" role="toolbar" aria-label="Aksi pilihan">
          <span>{selected.size} dipilih</span>
          <button
            type="button"
            className="t-trash-restore"
            disabled={selected.size === 0}
            onClick={() => {
              onRestore([...selected]);
              exitEdit();
            }}
          >
            <RotateCcw size={17} /> Pulihkan
          </button>
          <button
            type="button"
            className="t-trash-delete"
            disabled={selected.size === 0}
            onClick={() =>
              setConfirm({
                title: 'Hapus permanen?',
                body: `${selected.size} peristiwa akan hilang selamanya dan pengingatnya dibatalkan.`,
                actionLabel: 'Hapus permanen',
                onConfirm: () => {
                  onDeleteForever([...selected]);
                  exitEdit();
                },
              })
            }
          >
            <Trash2 size={17} /> Hapus
          </button>
        </div>
      )}

      {confirm && <ConfirmSheet confirm={confirm} onCancel={() => setConfirm(null)} />}
    </section>
  );
};

/* ============================ Kelola kalender ============================ */

interface ManageCalendarsViewProps {
  calendars: LocalCalendar[];
  defaultCalendarId: string;
  visibleCategories: Record<string, boolean>;
  eventCounts: Record<string, number>;
  hapticsEnabled: boolean;
  onOpenDrawer: () => void;
  onToggleVisible: (id: string) => void;
  onUpdateCalendar: (id: string, label: string, color: string) => void;
  onCreateCalendar: (label: string, color: string) => void;
  onDeleteCalendar: (id: string, mode: 'move' | 'trash') => void;
  onSetDefault: (id: string) => void;
}

export const ManageCalendarsView: React.FC<ManageCalendarsViewProps> = ({
  calendars,
  defaultCalendarId,
  visibleCategories,
  eventCounts,
  hapticsEnabled,
  onOpenDrawer,
  onToggleVisible,
  onUpdateCalendar,
  onCreateCalendar,
  onDeleteCalendar,
  onSetDefault,
}) => {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editLabel, setEditLabel] = React.useState('');
  const [editColor, setEditColor] = React.useState(CALENDAR_COLOR_OPTIONS[0]);
  const [creating, setCreating] = React.useState(false);
  const [newLabel, setNewLabel] = React.useState('');
  const [newColor, setNewColor] = React.useState(CALENDAR_COLOR_OPTIONS[5]);
  const [deleteTarget, setDeleteTarget] = React.useState<LocalCalendar | null>(null);

  const startEdit = (cal: LocalCalendar) => {
    setEditingId(cal.id);
    setEditLabel(cal.label);
    setEditColor(cal.color);
    setCreating(false);
  };

  const colorRow = (value: string, onPick: (color: string) => void) => (
    <div className="t-manage-colors" role="radiogroup" aria-label="Warna kalender">
      {CALENDAR_COLOR_OPTIONS.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={`Warna ${color}`}
          className={`t-manage-swatch${value === color ? ' is-active' : ''}`}
          style={{ backgroundColor: color }}
          onClick={() => onPick(color)}
        >
          {value === color && <Check size={16} strokeWidth={3.2} color="#FFFFFF" />}
        </button>
      ))}
    </div>
  );

  return (
    <section className="t-manage" aria-label="Kelola kalender">
      <header className="t-trash-head">
        <button
          type="button"
          className="t-trash-iconbtn"
          aria-label="Buka menu"
          onClick={() => {
            triggerHaptic('tick', hapticsEnabled);
            onOpenDrawer();
          }}
        >
          <StaggeredMenuIcon size={22} />
        </button>
        <div className="t-trash-titlewrap">
          <h1>Kelola kalender</h1>
          <p>{calendars.length} kalender di ponsel ini</p>
        </div>
      </header>

      <h2 className="t-manage-label">Kalender saya</h2>
      <div className="t-manage-card">
        {calendars.map((cal) => {
          const visible = visibleCategories[cal.id] !== false;
          const editing = editingId === cal.id;
          return (
            <div key={cal.id} className="t-manage-rowwrap">
              <div className="t-manage-row">
                <span
                  className="t-manage-dot"
                  style={{ backgroundColor: cal.color }}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  className="t-manage-main"
                  aria-expanded={editing}
                  onClick={() => (editing ? setEditingId(null) : startEdit(cal))}
                >
                  <span className="t-manage-name">
                    {cal.label}
                    {cal.id === defaultCalendarId && (
                      <span className="t-manage-badge">BAWAAN</span>
                    )}
                  </span>
                  <span className="t-manage-sub">
                    {eventCounts[cal.id] ?? 0} acara · ketuk untuk ubah
                  </span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={visible}
                  aria-label={`Tampilkan kalender ${cal.label}`}
                  className={`t-manage-toggle${visible ? ' is-on' : ''}`}
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onToggleVisible(cal.id);
                  }}
                >
                  <span aria-hidden="true" />
                </button>
              </div>
              {editing && (
                <div className="t-manage-editor">
                  <label className="t-manage-field">
                    <span>Nama kalender</span>
                    <input
                      value={editLabel}
                      maxLength={40}
                      onChange={(e) => setEditLabel(e.target.value)}
                      aria-label="Nama kalender"
                    />
                  </label>
                  {colorRow(editColor, setEditColor)}
                  <div className="t-manage-editor-actions">
                    <button
                      type="button"
                      className="t-manage-save"
                      disabled={!editLabel.trim()}
                      onClick={() => {
                        onUpdateCalendar(cal.id, editLabel.trim(), editColor);
                        setEditingId(null);
                      }}
                    >
                      <Check size={17} /> Simpan
                    </button>
                    {cal.id !== defaultCalendarId && (
                      <button
                        type="button"
                        className="t-manage-plain"
                        onClick={() => onSetDefault(cal.id)}
                      >
                        Jadikan bawaan
                      </button>
                    )}
                    {cal.id !== 'personal' && (
                      <button
                        type="button"
                        className="t-trash-delete"
                        onClick={() => setDeleteTarget(cal)}
                      >
                        <Trash2 size={17} /> Hapus kalender
                      </button>
                    )}
                  </div>
                  {cal.id === 'personal' && (
                    <p className="t-manage-hint">
                      Kalender Pribadi tidak bisa dihapus karena jadi tujuan pemindahan acara.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <h2 className="t-manage-label">Kalender baru</h2>
      <div className="t-manage-card">
        {creating ? (
          <div className="t-manage-editor">
            <label className="t-manage-field">
              <span>Nama kalender</span>
              <input
                value={newLabel}
                maxLength={40}
                placeholder="Mis. Arisan, Sekolah, Hobi"
                onChange={(e) => setNewLabel(e.target.value)}
                aria-label="Nama kalender baru"
              />
            </label>
            {colorRow(newColor, setNewColor)}
            <div className="t-manage-editor-actions">
              <button
                type="button"
                className="t-manage-save"
                disabled={!newLabel.trim()}
                onClick={() => {
                  onCreateCalendar(newLabel.trim(), newColor);
                  setNewLabel('');
                  setCreating(false);
                }}
              >
                <Plus size={17} /> Buat kalender
              </button>
              <button
                type="button"
                className="t-manage-plain"
                onClick={() => setCreating(false)}
              >
                <X size={17} /> Batal
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="t-manage-create"
            onClick={() => {
              setCreating(true);
              setEditingId(null);
            }}
          >
            <span className="t-manage-create-icon" aria-hidden="true">
              <Plus size={20} />
            </span>
            Buat kalender baru
            <Pencil size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <h2 className="t-manage-label">Kalender bawaan acara baru</h2>
      <div className="t-manage-card">
        <div className="t-manage-chips" role="radiogroup" aria-label="Kalender bawaan">
          {calendars.map((cal) => (
            <button
              key={cal.id}
              type="button"
              role="radio"
              aria-checked={cal.id === defaultCalendarId}
              className={`t-manage-chip${cal.id === defaultCalendarId ? ' is-active' : ''}`}
              onClick={() => onSetDefault(cal.id)}
            >
              <span
                className="t-manage-dot is-small"
                style={{ backgroundColor: cal.color }}
                aria-hidden="true"
              />
              {cal.label}
            </button>
          ))}
        </div>
        <p className="t-manage-hint">
          Acara baru otomatis masuk kalender ini, tetap bisa diganti di editor. Toggle
          menyembunyikan kalender di Bulan, Minggu, Hari, Jadwal, dan Pengingat; menu
          samping selalu sinkron.
        </p>
      </div>

      {deleteTarget && (
        <div
          className="t-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Hapus kalender ${deleteTarget.label}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="t-confirm-card">
            <h2>Hapus kalender {deleteTarget.label}?</h2>
            <p>
              {eventCounts[deleteTarget.id] ?? 0} acara di kalender ini mau diapakan?
            </p>
            <div className="t-confirm-stack">
              <button
                type="button"
                className="t-manage-save"
                onClick={() => {
                  onDeleteCalendar(deleteTarget.id, 'move');
                  setDeleteTarget(null);
                  setEditingId(null);
                }}
              >
                Pindah acara ke Pribadi
              </button>
              <button
                type="button"
                className="t-confirm-danger"
                onClick={() => {
                  onDeleteCalendar(deleteTarget.id, 'trash');
                  setDeleteTarget(null);
                  setEditingId(null);
                }}
              >
                Acara ikut masuk Sampah
              </button>
              <button
                type="button"
                className="t-confirm-cancel"
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
