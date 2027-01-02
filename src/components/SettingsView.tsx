import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, Download, Upload } from 'lucide-react';
import { HOLIDAY_REGIONS, formatDateKey as toDateKey, type HolidayRegion } from '../data/holidays';
import { LANGUAGE_OPTIONS, UI_TEXT, WEEKDAY_SHORT, type LangCode } from '../data/i18n';
import type { GlobalThemeId, PaletteDefinition } from '../data/palettes';
import { HIJRI_METHODS, type HijriMethod } from '../lib/calendarMath';
import { APP_VERSION_NAME } from '../lib/appVersion';
import {
  calendarMeta,
  exportEventsToIcs,
  getEventsForDate,
  parseIcsEvents,
  type CalendarEvent,
} from '../lib/events';
import type { UpdateStatus } from '../lib/updater';
import {
  REMINDER_OPTIONS,
  reminderLabel,
  type NotifStatus,
} from '../lib/notifications';
import { WHATS_NEW } from '../lib/whatsnew';
import { triggerHaptic } from '../lib/haptics';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { DisplayLayers } from './CalendarGrid';
import { ThemesAndIconsView } from './ThemesAndIconsView';
import {
  OPEN_METEO_ATTRIBUTION,
  OPEN_METEO_URL,
  placeLabel,
  searchWeatherPlaces,
  type WeatherPlace,
} from '../lib/weather';
import type { StorageStatus } from '../lib/sqliteStore';

export type SplitRatio = '70-30' | '50-50' | '90-10';

interface SettingsViewProps {
  lang: LangCode;
  region: HolidayRegion;
  globalTheme: GlobalThemeId;
  activePalette: PaletteDefinition;
  selectedIconCode: string | null;
  widgetOpacity: number;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  layers: DisplayLayers;
  splitRatio: SplitRatio;
  isDark: boolean;
  hapticsEnabled: boolean;
  dailySummaryEnabled: boolean;
  events: CalendarEvent[];
  updateStatus: UpdateStatus | null;
  notifStatus: NotifStatus | null;
  notifSound: boolean;
  notifVibrate: boolean;
  defaultReminderMinutes: number | null;
  onBack: () => void;
  onChangeLang: (lang: LangCode) => void;
  onChangeRegion: (region: HolidayRegion) => void;
  onSelectTheme: (id: GlobalThemeId) => void;
  onSelectIconCode: (code: string | null) => void;
  onChangeWidgetOpacity: (opacity: number) => void;
  onChangeHijriMethod: (m: HijriMethod) => void;
  onChangeHijriOffset: (offset: number) => void;
  onToggleMaghrib: () => void;
  onChangeLayers: (layers: DisplayLayers) => void;
  onChangeSplitRatio: (r: SplitRatio) => void;
  onToggleDark: () => void;
  onToggleHaptics: () => void;
  onToggleDailySummary: () => void;
  onToggleNotifSound: () => void;
  onToggleNotifVibrate: () => void;
  onChangeDefaultReminder: (minutes: number | null) => void;
  onRequestNotifPermission: () => void;
  onOpenExactAlarmSettings: () => void;
  onImportEvents: (newEvents: CalendarEvent[]) => void;
  onToast: (msg: string) => void;
  weatherEnabled: boolean;
  weatherPlace: WeatherPlace | null;
  onToggleWeather: () => void;
  onSelectWeatherPlace: (place: WeatherPlace | null) => void;
  storageStatus: StorageStatus | null;
}

/** Baris setelan lega: judul + subjudul, kontrol di kanan. Tanpa garis/border. */
const Row: React.FC<{
  title: string;
  subtitle?: string;
  subtitleAccent?: boolean;
  right?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ title, subtitle, subtitleAccent, right, children }) => (
  <div className="t-set-row">
    <div className="t-set-row-main">
      <div className="t-set-row-text">
        <span className="t-set-row-title">{title}</span>
        {subtitle && (
          <span className={`t-set-row-sub${subtitleAccent ? ' is-accent' : ''}`}>{subtitle}</span>
        )}
      </div>
      {right}
    </div>
    {children}
  </div>
);

const Toggle: React.FC<{ on: boolean; label: string; onToggle: () => void }> = ({
  on,
  label,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    className={`t-switch${on ? ' is-on' : ''}`}
    onClick={onToggle}
  >
    <span className="t-switch-thumb" />
  </button>
);

const Section: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <section className="t-set-section">
    <h2 className="t-set-section-label">{label}</h2>
    <div className="t-set-group">{children}</div>
  </section>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  region,
  globalTheme,
  activePalette,
  selectedIconCode,
  widgetOpacity,
  hijriMethod,
  hijriOffset,
  maghribRollover,
  layers,
  splitRatio,
  isDark,
  hapticsEnabled,
  dailySummaryEnabled,
  events,
  updateStatus,
  notifStatus,
  notifSound,
  notifVibrate,
  defaultReminderMinutes,
  onBack,
  onChangeLang,
  onChangeRegion,
  onSelectTheme,
  onSelectIconCode,
  onChangeWidgetOpacity,
  onChangeHijriMethod,
  onChangeHijriOffset,
  onToggleMaghrib,
  onChangeLayers,
  onChangeSplitRatio,
  onToggleDark,
  onToggleHaptics,
  onToggleDailySummary,
  onToggleNotifSound,
  onToggleNotifVibrate,
  onChangeDefaultReminder,
  onRequestNotifPermission,
  onOpenExactAlarmSettings,
  onImportEvents,
  onToast,
  weatherEnabled,
  weatherPlace,
  onToggleWeather,
  onSelectWeatherPlace,
  storageStatus,
}) => {
  const t = UI_TEXT[lang];
  const fileRef = useRef<HTMLInputElement>(null);
  const themesRef = useRef<HTMLDivElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [weatherQuery, setWeatherQuery] = useState('');
  const [weatherResults, setWeatherResults] = useState<WeatherPlace[]>([]);
  const [weatherSearching, setWeatherSearching] = useState(false);
  const [weatherSearchError, setWeatherSearchError] = useState('');

  const handleWeatherSearch = async () => {
    const q = weatherQuery.trim();
    if (q.length < 2 || weatherSearching) return;
    setWeatherSearching(true);
    setWeatherSearchError('');
    try {
      const results = await searchWeatherPlaces(q, lang);
      setWeatherResults(results);
      if (results.length === 0) setWeatherSearchError('Kota tidak ditemukan. Coba nama lain.');
    } catch {
      setWeatherResults([]);
      setWeatherSearchError('Pencarian kota gagal. Periksa koneksi lalu coba lagi.');
    } finally {
      setWeatherSearching(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  // Pratinjau mini: minggu berjalan dengan acara asli pengguna.
  const previewDays = useMemo(() => {
    const now = new Date();
    const mondayOffset = (now.getDay() + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const key = toDateKey(dt);
      return { dt, key, events: getEventsForDate(events, key), isToday: key === toDateKey(now) };
    });
  }, [events]);

  const notifGranted = notifStatus?.permission === 'granted';
  const notifSubtitle = !notifStatus?.native
    ? 'Di web pengingat tidak bunyi; di aplikasi Android pengingat bunyi dari sistem.'
    : notifGranted
      ? `Aktif · ${notifStatus.scheduled} pengingat terjadwal`
      : 'Perlu diaktifkan agar pengingat bisa bunyi';
  const exactSubtitle =
    notifStatus?.exactAlarm === true
      ? 'Aktif · pengingat bunyi tepat pada waktunya'
      : notifStatus?.exactAlarm === false
        ? 'Belum aktif · pengingat bisa terlambat beberapa menit'
        : 'Status terbaca di aplikasi Android';

  const updateSubtitle =
    updateStatus === null
      ? 'Aktif di aplikasi Android, dicek setiap aplikasi dibuka, unduh sendiri tanpa tombol.'
      : updateStatus.phase === 'up-to-date'
        ? `Sudah versi terbaru (v${updateStatus.currentVersion}).`
        : (updateStatus.message ??
          `Versi terbaru v${updateStatus.latestVersion ?? updateStatus.currentVersion}.`);

  return (
    <div className="t-set">
      <div className="t-set-header">
        <button type="button" className="t-set-back" aria-label="Kembali" onClick={onBack}>
          <ChevronLeft size={26} aria-hidden="true" />
        </button>
        <h1 className="t-set-title">Pengaturan kalender</h1>
      </div>

      {/* Kartu pratinjau kalender mini + ubah gaya */}
      <div className="t-set-preview">
        <div className="t-set-preview-week" aria-hidden="true">
          {previewDays.map(({ dt, key, events: dayEvents, isToday }, idx) => (
            <div key={key} className="t-set-preview-day">
              <span className={`t-set-preview-dow${idx === 6 ? ' is-sunday' : ''}`}>
                {WEEKDAY_SHORT[lang][dt.getDay()].slice(0, 3).toUpperCase()}
              </span>
              <span className={`t-set-preview-num${isToday ? ' is-today' : ''}${idx === 6 ? ' is-sunday' : ''}`}>
                {dt.getDate()}
              </span>
              <span className="t-set-preview-bars">
                {dayEvents.slice(0, 2).map((ev) => (
                  <span
                    key={ev.id}
                    className="t-set-preview-bar"
                    style={{
                      backgroundColor: calendarMeta(ev.category).solid,
                      color: calendarMeta(ev.category).onSolid,
                    }}
                  >
                    {ev.title}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="t-set-style-btn"
          onClick={() => themesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          Ubah gaya kalender
        </button>
      </div>

      <Section label="Informasi opsional">
        <Row title={t.language} subtitle={LANGUAGE_OPTIONS.find((o) => o.code === lang)?.label} subtitleAccent>
          <div className="t-set-chips">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                className={`t-option-pill${lang === opt.code ? ' is-active' : ''}`}
                aria-pressed={lang === opt.code}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onChangeLang(opt.code);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </Row>
        <Row title={t.region} subtitle={HOLIDAY_REGIONS.find((r) => r.id === region)?.label} subtitleAccent>
          <div className="t-set-chips">
            {HOLIDAY_REGIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`t-option-pill${region === r.id ? ' is-active' : ''}`}
                aria-pressed={region === r.id}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onChangeRegion(r.id);
                }}
              >
                {r.id} · {r.label}
              </button>
            ))}
          </div>
        </Row>
        <Row
          title={t.hijriMethod}
          subtitle={HIJRI_METHODS.find((m) => m.id === hijriMethod)?.label}
          subtitleAccent
        >
          <div className="t-set-chips">
            {HIJRI_METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`t-option-pill${hijriMethod === m.id ? ' is-active' : ''}`}
                aria-pressed={hijriMethod === m.id}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onChangeHijriMethod(m.id);
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="t-set-note">{HIJRI_METHODS.find((m) => m.id === hijriMethod)?.desc}</p>
        </Row>
        <Row title={t.hijriOffset} subtitle={hijriOffset === 0 ? 'Tanpa koreksi' : `${hijriOffset > 0 ? '+' : ''}${hijriOffset} hari`} subtitleAccent>
          <div className="t-set-chips">
            {[-2, -1, 0, 1, 2].map((off) => (
              <button
                key={off}
                type="button"
                className={`t-option-pill tabular-nums${hijriOffset === off ? ' is-active' : ''}`}
                aria-pressed={hijriOffset === off}
                onClick={() => onChangeHijriOffset(off)}
              >
                {off > 0 ? `+${off}` : off}
              </button>
            ))}
          </div>
        </Row>
        <Row
          title={t.maghribRollover}
          subtitle="Tanggal Hijriah berganti setelah Maghrib"
          right={<Toggle on={maghribRollover} label={t.maghribRollover} onToggle={onToggleMaghrib} />}
        />
        <Row
          title="Label Hijriah–Pasaran"
          subtitle="Contoh: 23 Rajab · Jumat Pon di sel tanggal"
          right={
            <Toggle
              on={layers.showHijriPasaran}
              label="Label Hijriah–Pasaran"
              onToggle={() => onChangeLayers({ ...layers, showHijriPasaran: !layers.showHijriPasaran })}
            />
          }
        />
        <Row
          title="Penanda puasa sunnah"
          subtitle="Puasa sunnah & Ayyamul Bidh"
          right={
            <Toggle
              on={layers.showFastingDots}
              label="Penanda puasa sunnah"
              onToggle={() => onChangeLayers({ ...layers, showFastingDots: !layers.showFastingDots })}
            />
          }
        />
        <Row
          title="Penanda libur & cuti"
          subtitle="Libur nasional dan cuti bersama"
          right={
            <Toggle
              on={layers.showHolidayLabels}
              label="Penanda libur dan cuti"
              onToggle={() => onChangeLayers({ ...layers, showHolidayLabels: !layers.showHolidayLabels })}
            />
          }
        />
        <Row
          title={t.highlightFullDay}
          subtitle="Sel tanggal acara seharian diwarnai penuh"
          right={
            <Toggle
              on={layers.highlightFullDayEvents}
              label={t.highlightFullDay}
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                onChangeLayers({ ...layers, highlightFullDayEvents: !layers.highlightFullDayEvents });
              }}
            />
          }
        />
      </Section>

      <Section label="Cuaca (opsional)">
        <Row
          title="Tampilkan cuaca"
          subtitle={
            weatherEnabled
              ? weatherPlace
                ? placeLabel(weatherPlace)
                : 'Pilih kota di bawah agar kartu cuaca tampil'
              : 'Mati — tidak ada permintaan jaringan untuk cuaca'
          }
          subtitleAccent={weatherEnabled && !!weatherPlace}
          right={<Toggle on={weatherEnabled} label="Tampilkan cuaca" onToggle={onToggleWeather} />}
        >
          {weatherEnabled && (
            <>
              <div className="t-weather-search">
                <input
                  type="search"
                  className="t-weather-input"
                  placeholder="Nama kota, mis. Malang"
                  aria-label="Cari kota untuk cuaca"
                  value={weatherQuery}
                  onChange={(e) => setWeatherQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleWeatherSearch();
                  }}
                />
                <button
                  type="button"
                  className="t-set-action"
                  disabled={weatherSearching || weatherQuery.trim().length < 2}
                  onClick={() => void handleWeatherSearch()}
                >
                  {weatherSearching ? 'Mencari…' : 'Cari kota'}
                </button>
              </div>
              {weatherSearchError && <p className="t-set-note" role="status">{weatherSearchError}</p>}
              {weatherResults.length > 0 && (
                <div className="t-set-chips">
                  {weatherResults.map((place) => (
                    <button
                      key={`${place.latitude},${place.longitude},${place.name}`}
                      type="button"
                      className={`t-option-pill${weatherPlace && placeLabel(weatherPlace) === placeLabel(place) ? ' is-active' : ''}`}
                      aria-pressed={!!weatherPlace && placeLabel(weatherPlace) === placeLabel(place)}
                      onClick={() => {
                        onSelectWeatherPlace(place);
                        setWeatherResults([]);
                        onToast(`Cuaca: ${placeLabel(place)}`);
                      }}
                    >
                      {placeLabel(place)}
                    </button>
                  ))}
                </div>
              )}
              {weatherPlace && (
                <div className="t-set-chips">
                  <button
                    type="button"
                    className="t-option-pill"
                    onClick={() => onSelectWeatherPlace(null)}
                  >
                    Hapus kota
                  </button>
                </div>
              )}
              <p className="t-set-note">
                Cuaca hanya dimuat setelah kamu menyalakannya dan memilih kota sendiri — tanpa
                izin lokasi/GPS dan tanpa akun. Prakiraan terakhir disimpan di perangkat agar
                tetap terbaca saat offline. <a href={OPEN_METEO_URL} target="_blank" rel="noreferrer">{OPEN_METEO_ATTRIBUTION}</a>
              </p>
            </>
          )}
        </Row>
      </Section>

      <Section label="Pengingat">
        <Row
          title="Izin notifikasi"
          subtitle={notifSubtitle}
          subtitleAccent={notifGranted}
          right={
            notifStatus?.native && !notifGranted ? (
              <button type="button" className="t-set-action" onClick={onRequestNotifPermission}>
                Aktifkan
              </button>
            ) : undefined
          }
        />
        <Row
          title="Alarm tepat waktu"
          subtitle={exactSubtitle}
          subtitleAccent={notifStatus?.exactAlarm === true}
          right={
            notifStatus?.native && notifStatus.exactAlarm === false ? (
              <button type="button" className="t-set-action" onClick={onOpenExactAlarmSettings}>
                Buka pengaturan
              </button>
            ) : undefined
          }
        />
        <Row
          title="Bunyi pengingat"
          subtitle={notifSound ? 'Berdering saat pengingat tiba' : 'Senyap, hanya tampil di layar'}
          right={<Toggle on={notifSound} label="Bunyi pengingat" onToggle={onToggleNotifSound} />}
        />
        <Row
          title="Getar pengingat"
          subtitle={notifVibrate ? 'HP bergetar saat pengingat tiba' : 'Tanpa getar'}
          right={<Toggle on={notifVibrate} label="Getar pengingat" onToggle={onToggleNotifVibrate} />}
        />
        <Row
          title="Ringkasan pagi"
          subtitle="Jam 06.00, berisi acara hari itu"
          right={<Toggle on={dailySummaryEnabled} label="Ringkasan pagi jam 06.00" onToggle={onToggleDailySummary} />}
        />
        <Row
          title="Pengingat bawaan acara baru"
          subtitle={defaultReminderMinutes == null ? 'Tidak ada' : reminderLabel(defaultReminderMinutes)}
          subtitleAccent
        >
          <div className="t-set-chips">
            <button
              type="button"
              className={`t-option-pill${defaultReminderMinutes == null ? ' is-active' : ''}`}
              aria-pressed={defaultReminderMinutes == null}
              onClick={() => onChangeDefaultReminder(null)}
            >
              Tidak ada
            </button>
            {REMINDER_OPTIONS.map((opt) => (
              <button
                key={opt.minutes}
                type="button"
                className={`t-option-pill${defaultReminderMinutes === opt.minutes ? ' is-active' : ''}`}
                aria-pressed={defaultReminderMinutes === opt.minutes}
                onClick={() => onChangeDefaultReminder(opt.minutes)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="t-set-note">
            Pengingat tetap bunyi saat aplikasi tertutup dan tanpa internet, dan terpasang ulang
            setelah HP restart. Bila aplikasi dipaksa berhenti (force stop), izin dimatikan, atau
            hemat baterai HP menahan aplikasi, pengingat bisa tidak bunyi sampai aplikasi dibuka lagi.
          </p>
        </Row>
      </Section>

      <Section label="Tampilan & rasa sentuh">
        <Row
          title={t.darkMode}
          subtitle={isDark ? 'Gelap' : 'Terang'}
          subtitleAccent
          right={<Toggle on={isDark} label={t.darkMode} onToggle={onToggleDark} />}
        />
        <Row
          title={t.haptics}
          subtitle="Getaran halus saat mengetuk dan menggeser"
          right={<Toggle on={hapticsEnabled} label={t.haptics} onToggle={onToggleHaptics} />}
        />
        <Row title={t.splitRatio} subtitle={splitRatio.replace('-', ':')} subtitleAccent>
          <div className="t-set-chips">
            {(['50-50', '70-30', '90-10'] as SplitRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                className={`t-option-pill tabular-nums${splitRatio === ratio ? ' is-active' : ''}`}
                aria-pressed={splitRatio === ratio}
                onClick={() => onChangeSplitRatio(ratio)}
              >
                {ratio.replace('-', ':')}
              </button>
            ))}
          </div>
        </Row>
      </Section>

      <Section label="Data & cadangan">
        <Row
          title="Penyimpanan acara"
          subtitle={
            storageStatus === null
              ? 'Memeriksa penyimpanan…'
              : storageStatus.mode === 'sqlite'
                ? `SQLite di perangkat · ${storageStatus.eventCount} acara · ${storageStatus.calendarCount} kalender${storageStatus.lastSavedAt ? ` · terakhir disimpan ${new Date(storageStatus.lastSavedAt).toLocaleString('id-ID')}` : ''}`
                : storageStatus.mode === 'checking'
                  ? 'Memeriksa penyimpanan…'
                  : `Penyimpanan lokal perangkat · ${storageStatus.eventCount} acara · ${storageStatus.calendarCount} kalender`
          }
          subtitleAccent={storageStatus?.mode === 'sqlite'}
        >
          {storageStatus?.message ? (
            <p className="t-set-note" role="status">{storageStatus.message}</p>
          ) : storageStatus?.mode === 'sqlite' ? (
            <p className="t-set-note">
              Acara dan kalender tersimpan di SQLite; salinan cadangan lokal tetap ditulis agar
              data bisa dipulihkan bila SQLite bermasalah.
            </p>
          ) : null}
        </Row>
        <Row title="Backup & sinkronisasi .ics" subtitle={`${events.length} acara tersimpan di perangkat ini`}>
          <div className="t-set-chips">
            <button
              type="button"
              className="t-option-pill"
              onClick={() => {
                exportEventsToIcs(events);
                onToast(t.copiedToast);
              }}
            >
              <Download size={15} aria-hidden="true" /> {t.exportIcs} ({events.length})
            </button>
            <button type="button" className="t-option-pill" onClick={() => fileRef.current?.click()}>
              <Upload size={15} aria-hidden="true" /> {t.importIcs}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".ics,text/calendar"
              className="is-hidden"
              onChange={handleFileChange}
            />
          </div>
        </Row>
        {!isInstalled && (isInstallable || isIOS) && (
          <Row title={t.installApp} subtitle="Pasang Tanggalan di layar utama">
            <div className="t-set-chips">
              <button
                type="button"
                className="t-set-action"
                onClick={() => (isInstallable ? install() : setShowIOSGuide(!showIOSGuide))}
              >
                {t.installApp}
              </button>
            </div>
            {showIOSGuide && (
              <p className="t-set-note">Ketuk tombol Bagikan di Safari, lalu pilih Tambahkan ke Layar Utama.</p>
            )}
          </Row>
        )}
      </Section>

      <Section label="Tentang & pembaruan">
        <Row
          title={`Tanggalan v${APP_VERSION_NAME}`}
          subtitle="Offline-first · tanpa login, iklan, dan pelacakan · cuaca opsional bila dinyalakan"
        />
        <Row
          title="Pembaruan otomatis"
          subtitle={
            updateSubtitle +
            (updateStatus?.lastCheckedAt
              ? ` Terakhir dicek ${new Date(updateStatus.lastCheckedAt).toLocaleString('id-ID')}.`
              : '')
          }
        />
        <Row title="Changelog versi" subtitle="Riwayat perubahan tiap versi">
          <div className="t-changelog">
            {WHATS_NEW.map((entry) => (
              <div key={entry.version} className="t-changelog-entry">
                <div className="t-changelog-head">
                  <span className="t-changelog-version">v{entry.version}</span>
                  {entry.version === APP_VERSION_NAME && (
                    <span className="t-changelog-badge">Versi terinstall</span>
                  )}
                </div>
                <ul className="t-changelog-items">
                  {entry.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Row>
        <Row
          title="Pintasan papan ketik"
          subtitle="Panah kiri/kanan pindah bulan · T hari ini · N tambah acara · Y tahun · H libur · C alat · S setelan · D gelap"
        />
      </Section>

      <div ref={themesRef} className="t-set-themes-anchor">
        <ThemesAndIconsView
          lang={lang}
          globalTheme={globalTheme}
          activePalette={activePalette}
          selectedIconCode={selectedIconCode}
          widgetOpacity={widgetOpacity}
          hapticsEnabled={hapticsEnabled}
          onSelectTheme={onSelectTheme}
          onSelectIconCode={onSelectIconCode}
          onChangeWidgetOpacity={onChangeWidgetOpacity}
          onToast={onToast}
        />
      </div>
    </div>
  );
};
