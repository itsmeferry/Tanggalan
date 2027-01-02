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
    month: 'short',
    year: 'numeric',
  })}, ${jam}`;
}

/**
 * Sinkronisasi otomatis sederhana (TGL-005 / TGL-074):
 * - Satu kartu status ringkas (Terakhir sinkron, saklar otomatis saat buka app,
 *   dan 1 tombol Sinkronkan sekarang yang menyinkronkan semua kalender perangkat).
 * - Satu kartu cadangan .ics offline tanpa akun.
 * - Tidak lagi menampilkan daftar panjang email/akun/toggle kalender.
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
  const [syncing, setSyncing] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [errorLabel, setErrorLabel] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const eventsRef = useRef(allEvents);
  eventsRef.current = allEvents;

  const persist = useCallback((next: DeviceSyncSettings) => {
    setSettings(next);
    saveDeviceSyncSettings(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const state = await checkDeviceSyncPermission();
      if (!cancelled) setPermission(state);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRequestPermission = async () => {
    triggerHaptic('tick', hapticsEnabled);
    setErrorLabel(null);
    const state = await requestDeviceSyncPermission();
    setPermission(state);
    if (state === 'granted') {
      onToast('Izin kalender diberikan');
    } else if (state === 'denied') {
      const msg =
        'Izin kalender ditolak. Tanggalan tetap jalan offline penuh; aktifkan izin di pengaturan Android.';
      setErrorLabel(msg);
      onToast('Izin kalender ditolak');
    }
  };

  const handleSyncNow = async () => {
    triggerHaptic('tick', hapticsEnabled);
    if (syncing) return;
    setSyncing(true);
    setErrorLabel(null);
    setStatusLabel('Menyinkronkan kalender perangkat…');
    try {
      const current = loadDeviceSyncSettings();
      let perm = await checkDeviceSyncPermission();
      if (perm === 'prompt') {
        perm = await requestDeviceSyncPermission();
        setPermission(perm);
      }
      if (perm === 'unavailable') {
        const msg = 'Sinkron perangkat hanya tersedia di aplikasi Android Tanggalan.';
        setErrorLabel(msg);
        onToast(msg);
        return;
      }
      if (perm !== 'granted') {
        const msg = 'Izin kalender belum diberikan.';
        setErrorLabel(msg);
        onToast(msg);
        return;
      }

      // Sinkron otomatis seluruh kalender perangkat tanpa daftar email/toggle manual.
      const deviceCalendars = await listDeviceCalendars();
      const allCalendarIds = deviceCalendars.map((c) => c.id);
      const writablePrimary = deviceCalendars.find((c) => c.primary && c.writable);
      const firstWritable = deviceCalendars.find((c) => c.writable);
      const effectiveSettings: DeviceSyncSettings = {
        ...current,
        selectedCalendarIds: allCalendarIds,
        targetCalendarId:
          current.targetCalendarId &&
          deviceCalendars.some((c) => c.id === current.targetCalendarId && c.writable)
            ? current.targetCalendarId
            : writablePrimary?.id ?? firstWritable?.id ?? null,
      };
      persist(effectiveSettings);

      const result = await runDeviceSync(
        eventsRef.current,
        effectiveSettings,
        defaultCalendarId,
        (phase) => {
          setStatusLabel(
            phase === 'pull'
              ? 'Menarik acara dari perangkat…'
              : phase === 'push'
                ? 'Mengirim acara ke perangkat…'
                : 'Membersihkan acara terhapus…'
          );
        }
      );

      onApplyAllEvents(result.events);
      const updated: DeviceSyncSettings = {
        ...effectiveSettings,
        lastSyncAt: result.syncedAt,
        lastSummary: result.summary,
      };
      persist(updated);
      onSynced(result.syncedAt);
      setStatusLabel(result.summary);
      triggerHaptic('confirm', hapticsEnabled);
      onToast(
        result.stats.pulledNew + result.stats.pulledUpdated + result.stats.pushedNew + result.stats.pushedUpdated > 0
          ? `Sinkron selesai · ${result.stats.pulledNew + result.stats.pulledUpdated + result.stats.pushedNew + result.stats.pushedUpdated} acara diperbarui`
          : 'Sinkron selesai · Sudah cocok'
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Sinkron gagal. Coba lagi nanti.';
      setErrorLabel(msg);
      onToast(msg);
    } finally {
      setSyncing(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const parsed = parseIcsEvents(text);
        if (parsed.length === 0) {
          onToast('Tidak ada acara ditemukan di file .ics');
          return;
        }
        onImportEvents(parsed);
        triggerHaptic('confirm', hapticsEnabled);
        onToast(`${parsed.length} acara diimpor`);
      } catch {
        onToast('Gagal membaca file .ics');
      }
    };
    reader.readAsText(file);
  };

  const autoOn = settings.mode === 'auto';
  const statusDotClass =
    permission === 'granted' && settings.lastSyncAt
      ? 'is-ok'
      : permission === 'denied' || errorLabel
        ? 'is-warn'
        : 'is-idle';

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
          <StaggeredMenuIcon size={22} />
        </button>
        <div className="t-trash-titlewrap">
          <h1>Sinkronkan</h1>
          <p>Otomatis &amp; tetap offline</p>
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
                    ? 'Siap disinkronkan'
                    : formatLastSync(settings.lastSyncAt)}
            </strong>
            <small>
              {permission === 'unavailable'
                ? 'Di web sinkron perangkat tidak tersedia. Cadangan .ics tetap aktif.'
                : 'Semua kalender perangkat disinkronkan otomatis tanpa daftar manual.'}
            </small>
          </div>
        </div>

        {syncing && (
          <div className="t-sync-bar" aria-hidden="true">
            <span className="t-sync-bar-fill is-running" />
          </div>
        )}

        <p className="t-sync-label" role="status" aria-live="polite">
          {errorLabel ?? statusLabel ?? settings.lastSummary ?? 'Siap menyinkronkan.'}
        </p>

        <div className="t-sync-row">
          <div className="t-sync-grow">
            <strong>Sinkron otomatis saat buka app</strong>
            <small>Menyelaraskan acara secara diam-diam di latar belakang.</small>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoOn}
            aria-label="Sinkron otomatis saat buka app"
            className={`t-switch${autoOn ? ' is-on' : ''}`}
            onClick={() => {
              triggerHaptic('tick', hapticsEnabled);
              const nextMode = autoOn ? 'manual' : 'auto';
              persist({ ...settings, mode: nextMode });
              onToast(nextMode === 'auto' ? 'Sinkron otomatis aktif' : 'Sinkron otomatis dimatikan');
            }}
          >
            <span className="t-switch-thumb" />
          </button>
        </div>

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
              Izinkan &amp; sinkronkan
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

      <div className="t-sync-card">
        <h2>Cadangan file</h2>
        <p className="t-sync-hint">
          Tanpa akun. Simpan atau pulihkan acara lewat file .ics kapan pun.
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
