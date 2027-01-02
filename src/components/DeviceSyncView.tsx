import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarSync,
  Download,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Upload,
} from 'lucide-react';
import { StaggeredMenuIcon } from './StaggeredMenuIcon';
import {
  exportEventsToIcs,
  parseIcsEvents,
  type CalendarEvent,
} from '../lib/events';
import {
  checkDeviceSyncPermission,
  listDeviceCalendars,
  loadDeviceSyncSettings,
  openDeviceSyncAppSettings,
  requestDeviceSyncPermission,
  runDeviceSync,
  saveDeviceSyncSettings,
  type DeviceCalendar,
  type DeviceSyncPermission,
  type DeviceSyncSettings,
} from '../lib/deviceSync';
import { triggerHaptic } from '../lib/haptics';

interface DeviceSyncViewProps {
  /** Semua acara termasuk Sampah (tombstone sinkron). */
  allEvents: CalendarEvent[];
  defaultCalendarId: string;
  hapticsEnabled: boolean;
  onOpenDrawer: () => void;
  onApplyAllEvents: (events: CalendarEvent[]) => void;
  onImportEvents: (newEvents: CalendarEvent[]) => void;
  onSynced: (syncedAt: string) => void;
  onToast: (msg: string) => void;
}

function formatLastSync(iso: string | null): string {
  if (!iso) return 'Belum pernah sinkron';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Belum pernah sinkron';
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  const jam = `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  if (sameDay) return `Terakhir sinkron hari ini, ${jam}`;
  return `Terakhir sinkron ${d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })}, ${jam}`;
}

function argbToCss(color: number): string | null {
  if (!color) return null;
  const rgb = color & 0x00ffffff;
  return `#${rgb.toString(16).padStart(6, '0')}`;
}

/**
 * Sinkron kalender perangkat (poin 2) mengikuti preview ACC: kartu status +
 * tombol Sinkronkan sekarang, daftar kalender perangkat dengan saklar,
 * kalender tujuan kirim, otomatis/manual, dan cadangan .ics tanpa akun.
 * Status izin ditampilkan jujur: ditolak / belum diminta / hanya Android.
 */
export const DeviceSyncView: React.FC<DeviceSyncViewProps> = ({
  allEvents,
  defaultCalendarId,
  hapticsEnabled,
  onOpenDrawer,
  onApplyAllEvents,
  onImportEvents,
  onSynced,
  onToast,
}) => {
  const [settings, setSettings] = useState<DeviceSyncSettings>(loadDeviceSyncSettings);
  const [permission, setPermission] = useState<DeviceSyncPermission | 'checking'>('checking');
  const [calendars, setCalendars] = useState<DeviceCalendar[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState<string | null>(null);
  const [errorLabel, setErrorLabel] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const eventsRef = useRef(allEvents);
  eventsRef.current = allEvents;

  const persist = useCallback((next: DeviceSyncSettings) => {
    setSettings(next);
    saveDeviceSyncSettings(next);
  }, []);

  const refreshCalendars = useCallback(
    async (current: DeviceSyncSettings) => {
      try {
        const list = await listDeviceCalendars();
        setCalendars(list);
        // Pilihan pertama: kalender utama (atau bisa-ditulis pertama)
        // langsung terpilih + jadi tujuan, supaya satu ketuk langsung jalan.
        if (current.selectedCalendarIds.length === 0 && list.length > 0) {
          const primary = list.find((c) => c.primary) ?? list[0];
          const writablePrimary = list.find((c) => c.primary && c.writable);
          const firstWritable = list.find((c) => c.writable);
          persist({
            ...current,
            selectedCalendarIds: [primary.id],
            targetCalendarId:
              current.targetCalendarId ?? writablePrimary?.id ?? firstWritable?.id ?? null,
          });
        } else if (
          current.targetCalendarId &&
          !list.some((c) => c.id === current.targetCalendarId && c.writable)
        ) {
          persist({
            ...current,
            targetCalendarId: list.find((c) => c.writable)?.id ?? null,
          });
        }
      } catch {
        const msg = 'Gagal membaca daftar kalender perangkat. Coba lagi.';
        setErrorLabel(msg);
        onToast(msg);
      }
    },
    [persist, onToast]
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const state = await checkDeviceSyncPermission();
      if (cancelled) return;
      setPermission(state);
      if (state === 'granted') {
        await refreshCalendars(loadDeviceSyncSettings());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshCalendars]);

  const handleRequestPermission = async () => {
    triggerHaptic('tick', hapticsEnabled);
    setErrorLabel(null);
    const state = await requestDeviceSyncPermission();
    setPermission(state);
    if (state === 'granted') {
      await refreshCalendars(loadDeviceSyncSettings());
      onToast('Izin kalender diberikan');
    } else if (state === 'denied') {
      setErrorLabel(
        'Izin kalender ditolak. Tanggalan tetap jalan offline penuh; sinkron perangkat mati sampai izin diberikan di pengaturan Android.'
      );
      onToast('Izin kalender ditolak');
    }
  };

  const toggleCalendar = (id: string) => {
    triggerHaptic('tick', hapticsEnabled);
    const selected = settings.selectedCalendarIds.includes(id)
      ? settings.selectedCalendarIds.filter((v) => v !== id)
      : [...settings.selectedCalendarIds, id];
    persist({ ...settings, selectedCalendarIds: selected });
  };

  const handleSyncNow = async () => {
    if (syncing) return;
    triggerHaptic('tick', hapticsEnabled);
    setErrorLabel(null);
    if (permission !== 'granted') {
      await handleRequestPermission();
      return;
    }
    if (settings.selectedCalendarIds.length === 0) {
      setErrorLabel('Pilih dulu minimal satu kalender perangkat yang disinkronkan.');
      return;
    }
    setSyncing(true);
    setPhaseLabel('Menarik acara dari kalender perangkat…');
    try {
      const result = await runDeviceSync(
        eventsRef.current,
        settings,
        defaultCalendarId,
        (phase) =>
          setPhaseLabel(
            phase === 'pull'
              ? 'Menarik acara dari kalender perangkat…'
              : phase === 'push'
                ? 'Mengirim acara Tanggalan ke perangkat…'
                : 'Menghapus salinan acara Sampah di perangkat…'
          )
      );
      onApplyAllEvents(result.events);
      persist({
        ...settings,
        lastSyncAt: result.syncedAt,
        lastSummary: result.summary,
      });
      onSynced(result.syncedAt);
      setPhaseLabel(result.summary);
      onToast('Sinkron selesai');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'PERMISSION_DENIED') {
        setPermission('denied');
        setErrorLabel(
          'Izin kalender belum diberikan, sinkron tidak dijalankan. Beri izin dulu, lalu coba lagi.'
        );
        onToast('Izin kalender belum diberikan');
      } else {
        const msg = err instanceof Error ? err.message : 'Sinkron gagal. Coba lagi.';
        setErrorLabel(msg);
        onToast(msg);
      }
      setPhaseLabel(null);
    } finally {
      setSyncing(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseIcsEvents(String(reader.result ?? ''));
      if (parsed.length > 0) {
        onImportEvents(parsed);
        onToast(`${parsed.length} acara diimpor`);
      } else {
        onToast('Berkas .ics tidak berisi acara');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeCount = allEvents.filter((ev) => !ev.deletedAt).length;
  const writableCalendars = calendars.filter((c) => c.writable);
  const statusDotClass =
    permission === 'granted' ? 'is-ok' : permission === 'checking' ? 'is-wait' : 'is-off';

  return (
    <section className="t-sync" aria-label="Sinkron kalender perangkat">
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
          <StaggeredMenuIcon size={24} />
        </button>
        <div className="t-trash-titlewrap">
          <h1>Sinkronkan</h1>
          <p>Data tetap aman di ponsel</p>
        </div>
      </header>

      <div className="t-sync-card">
        <div className="t-sync-statusrow">
          <span className={`t-sync-dot ${statusDotClass}`} aria-hidden="true" />
          <div className="t-sync-grow">
            <strong>
              {permission === 'unavailable'
                ? 'Hanya di aplikasi Android'
                : permission === 'denied'
                  ? 'Izin kalender ditolak'
                  : permission === 'prompt'
                    ? 'Izin kalender belum diberikan'
                    : formatLastSync(settings.lastSyncAt)}
            </strong>
            <small>
              {permission === 'unavailable'
                ? 'Di web sinkron perangkat tidak tersedia. Cadangan .ics di bawah tetap bisa dipakai.'
                : 'Offline tetap jalan penuh — sinkron hanya menyalin antara Tanggalan dan kalender perangkat.'}
            </small>
          </div>
        </div>

        {syncing && (
          <div className="t-sync-bar" aria-hidden="true">
            <span className="t-sync-bar-fill is-running" />
          </div>
        )}
        <p className="t-sync-label" role="status" aria-live="polite">
          {errorLabel ??
            phaseLabel ??
            settings.lastSummary ??
            'Siap. Belum ada perubahan menunggu.'}
        </p>

        {permission === 'granted' || permission === 'checking' ? (
          <button
            type="button"
            className="t-sync-btn"
            disabled={syncing || permission === 'checking'}
            onClick={() => void handleSyncNow()}
          >
            <RefreshCw size={18} aria-hidden="true" className={syncing ? 't-sync-spin' : ''} />
            {syncing ? 'Menyinkronkan…' : 'Sinkronkan sekarang'}
          </button>
        ) : permission === 'unavailable' ? (
          <button type="button" className="t-sync-btn" disabled>
            <Smartphone size={18} aria-hidden="true" />
            Buka di aplikasi Android untuk sinkron
          </button>
        ) : (
          <>
            <button
              type="button"
              className="t-sync-btn"
              onClick={() => void handleRequestPermission()}
            >
              <CalendarSync size={18} aria-hidden="true" />
              Izinkan akses kalender
            </button>
            {permission === 'denied' && (
              <button
                type="button"
                className="t-sync-btn is-ghost"
                onClick={() =>
                  void openDeviceSyncAppSettings().then((ok) => {
                    if (!ok) onToast('Gagal membuka pengaturan aplikasi');
                  })
                }
              >
                <ShieldAlert size={18} aria-hidden="true" />
                Buka pengaturan aplikasi
              </button>
            )}
          </>
        )}
      </div>

      {permission === 'granted' && (
        <div className="t-sync-card">
          <h2>Kalender yang disinkronkan</h2>
          <p className="t-sync-hint">
            Pilih kalender perangkat yang ditarik ke Tanggalan. Yang mati tetap
            tampil di aplikasi lain, hanya tidak disalin ke sini.
          </p>
          {calendars.length === 0 ? (
            <p className="t-sync-label">
              Tidak ada kalender di perangkat ini. Buat kalender dulu di aplikasi
              kalender bawaan HP, lalu kembali ke sini.
            </p>
          ) : (
            calendars.map((cal) => {
              const on = settings.selectedCalendarIds.includes(cal.id);
              const cssColor = argbToCss(cal.color);
              return (
                <div className="t-sync-row" key={cal.id}>
                  <span
                    className="t-sync-calicon"
                    style={cssColor ? { backgroundColor: cssColor } : undefined}
                    aria-hidden="true"
                  >
                    <Smartphone size={19} />
                  </span>
                  <div className="t-sync-grow">
                    <strong>{cal.name || 'Kalender perangkat'}</strong>
                    <small>
                      {cal.accountName || cal.accountType || 'Di perangkat ini'}
                      {cal.primary ? ' · Utama' : ''}
                      {cal.writable ? '' : ' · Hanya baca'}
                    </small>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`Sinkron ${cal.name || 'kalender perangkat'}`}
                    className={`t-switch${on ? ' is-on' : ''}`}
                    onClick={() => toggleCalendar(cal.id)}
                  >
                    <span className="t-switch-thumb" />
                  </button>
                </div>
              );
            })
          )}

          {writableCalendars.length > 0 && (
            <label className="t-sync-target">
              <span>
                <strong>Kalender tujuan kirim</strong>
                <small>
                  Acara Tanggalan ({activeCount}) yang belum tertaut dikirim ke sini.
                </small>
              </span>
              <select
                value={settings.targetCalendarId ?? ''}
                onChange={(e) =>
                  persist({ ...settings, targetCalendarId: e.target.value || null })
                }
                aria-label="Kalender tujuan kirim"
              >
                <option value="">Belum dipilih</option>
                {writableCalendars.map((cal) => (
                  <option key={cal.id} value={cal.id}>
                    {cal.name || 'Kalender perangkat'}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="t-sync-seg" role="group" aria-label="Mode sinkron">
            <button
              type="button"
              className={settings.mode === 'auto' ? 'is-on' : ''}
              aria-pressed={settings.mode === 'auto'}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                persist({ ...settings, mode: 'auto' });
                onToast('Sinkron otomatis aktif');
              }}
            >
              Otomatis
            </button>
            <button
              type="button"
              className={settings.mode === 'manual' ? 'is-on' : ''}
              aria-pressed={settings.mode === 'manual'}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                persist({ ...settings, mode: 'manual' });
                onToast('Sinkron manual aktif');
              }}
            >
              Manual saja
            </button>
          </div>
          <p className="t-sync-hint">
            Pengingat, undangan, lampiran, dan warna acara tidak ikut sinkron.
            Acara yang dihapus di Tanggalan ikut terhapus di perangkat;
            sebaliknya acara yang hilang di perangkat tidak menghapus acara
            Tanggalan.
          </p>
        </div>
      )}

      <div className="t-sync-card">
        <h2>Cadangan file</h2>
        <p className="t-sync-hint">
          Tanpa akun. File .ics bisa disimpan sendiri dan diimpor lagi kapan pun.
        </p>
        <div className="t-sync-btnrow">
          <button
            type="button"
            className="t-sync-btn is-ghost"
            onClick={() => {
              exportEventsToIcs(allEvents.filter((ev) => !ev.deletedAt));
              onToast('Cadangan .ics dibuat');
            }}
          >
            <Download size={17} aria-hidden="true" />
            Ekspor .ics
          </button>
          <button
            type="button"
            className="t-sync-btn is-ghost"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={17} aria-hidden="true" />
            Impor .ics
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".ics,text/calendar"
            className="is-hidden"
            onChange={handleImportFile}
          />
        </div>
      </div>
    </section>
  );
};
