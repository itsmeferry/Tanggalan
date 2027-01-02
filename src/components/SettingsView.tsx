import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Download, Trash2, Upload } from 'lucide-react';
import { HOLIDAY_REGIONS, type HolidayRegion } from '../data/holidays';
import { LANGUAGE_OPTIONS, MONTH_NAMES, UI_TEXT, type LangCode } from '../data/i18n';
import type { GlobalThemeId, PaletteDefinition } from '../data/palettes';
import { getDaySummary, HIJRI_METHODS, type HijriMethod } from '../lib/calendarMath';
import { APP_VERSION_NAME } from '../lib/appVersion';
import {
  exportEventsToIcs,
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
export type ThemeMode = 'system' | 'light' | 'dark';
export type WeekStart = 'mon' | 'sun';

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
  showHolidays: boolean;
  showIslamicNotes: boolean;
  weekStart: WeekStart;
  themeMode: ThemeMode;
  splitRatio: SplitRatio;
  isDark: boolean;
  hapticsEnabled: boolean;
  dailySummaryEnabled: boolean;
  events: CalendarEvent[];
  trashCount: number;
  updateStatus: UpdateStatus | null;
  notifStatus: NotifStatus | null;
  notifSound: boolean;
  notifVibrate: boolean;
  defaultReminderMinutes: number | null;
  nextHolidayTitle: string;
  nextHolidayDays: number;
  onBack: () => void;
  onChangeLang: (lang: LangCode) => void;
  onChangeRegion: (region: HolidayRegion) => void;
  onSelectPalette: (code: string) => void;
  onToggleNusantaraAuto: () => void;
  onChangeWidgetOpacity: (opacity: number) => void;
  onChangeHijriMethod: (m: HijriMethod) => void;
  onChangeHijriOffset: (offset: number) => void;
  onToggleMaghrib: () => void;
  onChangeLayers: (layers: DisplayLayers) => void;
  onToggleHolidays: () => void;
  onToggleIslamicNotes: () => void;
  onChangeWeekStart: (start: WeekStart) => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeSplitRatio: (r: SplitRatio) => void;
  onToggleHaptics: () => void;
  onToggleDailySummary: () => void;
  onToggleNotifSound: () => void;
  onToggleNotifVibrate: () => void;
  onChangeDefaultReminder: (minutes: number | null) => void;
  onRequestNotifPermission: () => void;
  onOpenExactAlarmSettings: () => void;
  onImportEvents: (newEvents: CalendarEvent[]) => void;
  onOpenTrash: () => void;
  onCheckUpdate: () => void;
  onToast: (msg: string) => void;
  weatherEnabled: boolean;
  weatherPlace: WeatherPlace | null;
  onToggleWeather: () => void;
  onSelectWeatherPlace: (place: WeatherPlace | null) => void;
  storageStatus: StorageStatus | null;
}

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

const SegmentedPill = <T extends string>({
  value,
  options,
  ariaLabel,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  ariaLabel: string;
  onChange: (next: T) => void;
}) => (
  <div className="t-seg" role="group" aria-label={ariaLabel}>
    {options.map((opt) => {
      const active = value === opt.id;
      return (
        <button
          key={opt.id}
          type="button"
          className={`t-seg-btn${active ? ' is-active' : ''}`}
          aria-pressed={active}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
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
  showHolidays,
  showIslamicNotes,
  weekStart,
  themeMode,
  splitRatio,
  isDark,
  hapticsEnabled,
  dailySummaryEnabled,
  events,
  trashCount,
  updateStatus,
  notifStatus,
  notifSound,
  notifVibrate,
  defaultReminderMinutes,
  nextHolidayTitle,
  nextHolidayDays,
  onBack,
  onChangeLang,
  onChangeRegion,
  onSelectPalette,
  onToggleNusantaraAuto,
  onChangeWidgetOpacity,
  onChangeHijriMethod,
  onChangeHijriOffset,
  onToggleMaghrib,
  onChangeLayers,
  onToggleHolidays,
  onToggleIslamicNotes,
  onChangeWeekStart,
  onChangeThemeMode,
  onChangeSplitRatio,
  onToggleHaptics,
  onToggleDailySummary,
  onToggleNotifSound,
  onToggleNotifVibrate,
  onChangeDefaultReminder,
  onRequestNotifPermission,
  onOpenExactAlarmSettings,
  onImportEvents,
  onOpenTrash,
  onCheckUpdate,
  onToast,
  weatherEnabled,
  weatherPlace,
  onToggleWeather,
  onSelectWeatherPlace,
  storageStatus,
}) => {
  const t = UI_TEXT[lang];
  const fileRef = useRef<HTMLInputElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [showMoreDisplay, setShowMoreDisplay] = useState(false);
  const [showMoreNotif, setShowMoreNotif] = useState(false);
  const [showMoreApp, setShowMoreApp] = useState(false);
  const [weatherQuery, setWeatherQuery] = useState('');
  const [weatherResults, setWeatherResults] = useState<WeatherPlace[]>([]);
  const [weatherSearching, setWeatherSearching] = useState(false);
  const [weatherSearchError, setWeatherSearchError] = useState('');

  const today = useMemo(() => new Date(), []);
  const todaySummary = useMemo(
    () => getDaySummary(today, hijriMethod, hijriOffset, maghribRollover),
    [today, hijriMethod, hijriOffset, maghribRollover]
  );

  const showHijri = layers.showHijri ?? layers.showHijriPasaran;
  const showPasaran = layers.showPasaran ?? layers.showHijriPasaran;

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
      ? `Versi v${APP_VERSION_NAME} · Ketuk untuk cek pembaruan`
      : updateStatus.phase === 'up-to-date'
        ? `Sudah versi terbaru (v${APP_VERSION_NAME})`
        : updateStatus.phase === 'checking'
          ? 'Memeriksa pembaruan…'
          : (updateStatus.message ?? `Versi v${APP_VERSION_NAME}`);

  const clampedOpacity = Math.max(20, Math.min(100, widgetOpacity));
  const previewBgRgb = isDark ? '24, 29, 39' : '255, 255, 255';
  const previewInk = isDark ? '#F1F5F9' : '#111827';
  const previewMuted = isDark ? '#AAB5C8' : '#5C6676';

  return (
    <div className="t-set">
      <div className="t-set-header">
        <button type="button" className="t-set-back" aria-label="Kembali" onClick={onBack}>
          <ChevronLeft size={24} aria-hidden="true" />
        </button>
        <h1 className="t-set-title">Setelan</h1>
      </div>

      {/* 1. TEMA & IKON LAUNCHER (Hero Card) */}
      <ThemesAndIconsView
        globalTheme={globalTheme}
        activePalette={activePalette}
        selectedIconCode={selectedIconCode}
        hapticsEnabled={hapticsEnabled}
        onSelectPalette={onSelectPalette}
        onToggleNusantaraAuto={onToggleNusantaraAuto}
      />

      {/* 2. TAMPILAN */}
      <Section label="Tampilan">
        <Row title="Mode Layar">
          <SegmentedPill<ThemeMode>
            ariaLabel="Mode Layar"
            value={themeMode}
            options={[
              { id: 'system', label: 'Sistem' },
              { id: 'light', label: 'Terang' },
              { id: 'dark', label: 'Gelap' },
            ]}
            onChange={(next) => {
              triggerHaptic('tick', hapticsEnabled);
              onChangeThemeMode(next);
            }}
          />
        </Row>
        <Row title="Awal Pekan">
          <SegmentedPill<WeekStart>
            ariaLabel="Awal Pekan"
            value={weekStart}
            options={[
              { id: 'mon', label: 'Senin' },
              { id: 'sun', label: 'Minggu' },
            ]}
            onChange={(next) => {
              triggerHaptic('tick', hapticsEnabled);
              onChangeWeekStart(next);
            }}
          />
        </Row>
        <Row
          title="Kalender Hijriah"
          subtitle="Tampil di tanggal & agenda"
          right={
            <Toggle
              on={showHijri}
              label="Kalender Hijriah"
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                const next = !showHijri;
                onChangeLayers({
                  ...layers,
                  showHijri: next,
                  showPasaran,
                  showHijriPasaran: next || showPasaran,
                });
              }}
            />
          }
        />
        <Row
          title="Pasaran & Weton Jawa"
          subtitle="Legi, Pahing, Pon, Wage, Kliwon"
          right={
            <Toggle
              on={showPasaran}
              label="Pasaran & Weton Jawa"
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                const next = !showPasaran;
                onChangeLayers({
                  ...layers,
                  showHijri,
                  showPasaran: next,
                  showHijriPasaran: showHijri || next,
                });
              }}
            />
          }
        />

        <button
          type="button"
          className="t-set-expand-btn"
          aria-expanded={showMoreDisplay}
          onClick={() => setShowMoreDisplay((v) => !v)}
        >
          <span>Opsi tampilan lanjutan</span>
          <ChevronDown
            size={16}
            className={`t-set-expand-icon${showMoreDisplay ? ' is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showMoreDisplay && (
          <div className="t-set-advanced">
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
            <Row
              title={t.hijriOffset}
              subtitle={hijriOffset === 0 ? 'Tanpa koreksi' : `${hijriOffset > 0 ? '+' : ''}${hijriOffset} hari`}
              subtitleAccent
            >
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
            <Row
              title="Tampilkan cuaca"
              subtitle={
                weatherEnabled
                  ? weatherPlace
                    ? placeLabel(weatherPlace)
                    : 'Pilih kota di bawah agar kartu cuaca tampil'
                  : 'Mati — tanpa permintaan jaringan'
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
                    Tanpa izin GPS &amp; tanpa akun. Prakiraan disimpan lokal agar tetap terbaca offline.{' '}
                    <a href={OPEN_METEO_URL} target="_blank" rel="noreferrer">{OPEN_METEO_ATTRIBUTION}</a>
                  </p>
                </>
              )}
            </Row>
          </div>
        )}
      </Section>

      {/* 3. WIDGET BERANDA */}
      <Section label="Widget Beranda">
        <div className="t-widget-card">
          <div className="t-widget-slider-head">
            <div className="t-set-row-text">
              <span className="t-set-row-title">Transparansi Latar Widget</span>
              <span className="t-set-row-sub">Sinkron ke widget layar utama &amp; kunci</span>
            </div>
            <span className="t-widget-pct tabular-nums">{clampedOpacity}%</span>
          </div>

          <input
            type="range"
            className="t-widget-range"
            min={20}
            max={100}
            step={1}
            aria-label="Transparansi Latar Widget"
            value={clampedOpacity}
            onChange={(e) => onChangeWidgetOpacity(Number(e.target.value))}
          />

          <div
            className="t-widget-stage"
            style={{
              background: isDark
                ? `linear-gradient(135deg, ${activePalette.primary}88, #1E293B, #0F172A)`
                : `linear-gradient(135deg, ${activePalette.primaryContainer}, ${activePalette.tertiary}55, ${activePalette.primary}45)`,
            }}
            aria-label="Pratinjau mini widget"
          >
            <div
              className="t-widget-preview-box"
              style={{
                backgroundColor: `rgba(${previewBgRgb}, ${(clampedOpacity / 100).toFixed(2)})`,
                color: previewInk,
              }}
            >
              <span
                className="t-widget-preview-badge tabular-nums"
                style={{ backgroundColor: activePalette.primary, color: '#FFFFFF' }}
              >
                {today.getDate()}
              </span>
              <div className="t-widget-preview-copy">
                <span className="t-widget-preview-month" style={{ color: 'var(--t-primary-ink)' }}>
                  {MONTH_NAMES[lang][today.getMonth()]} {today.getFullYear()}
                </span>
                <span className="t-widget-preview-weton">{todaySummary.javanese.weton}</span>
                <span className="t-widget-preview-hijri" style={{ color: previewMuted }}>
                  {todaySummary.hijri.day} {todaySummary.hijri.monthName} {todaySummary.hijri.year} H
                </span>
              </div>
              <span
                className="t-widget-preview-cd tabular-nums"
                style={{ backgroundColor: '#B91C1C', color: '#FFFFFF' }}
                title={nextHolidayTitle}
              >
                {nextHolidayDays <= 0 ? 'HARI INI' : `H-${nextHolidayDays}`}
              </span>
            </div>
          </div>
        </div>
      </Section>

      {/* 4. NOTIFIKASI & HARI PENTING */}
      <Section label="Notifikasi & Hari Penting">
        <Row
          title="Pengingat Bawaan"
          subtitle="Untuk acara baru"
          right={
            <button
              type="button"
              className="t-set-chip-btn tabular-nums"
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                setShowReminderPicker((v) => !v);
              }}
            >
              {defaultReminderMinutes == null ? 'Mati' : reminderLabel(defaultReminderMinutes).replace(' sebelumnya', '').replace(' menit', ' mnt')}
            </button>
          }
        >
          {showReminderPicker && (
            <div className="t-set-chips">
              <button
                type="button"
                className={`t-option-pill${defaultReminderMinutes == null ? ' is-active' : ''}`}
                aria-pressed={defaultReminderMinutes == null}
                onClick={() => {
                  onChangeDefaultReminder(null);
                  setShowReminderPicker(false);
                }}
              >
                Mati
              </button>
              {REMINDER_OPTIONS.map((opt) => (
                <button
                  key={opt.minutes}
                  type="button"
                  className={`t-option-pill${defaultReminderMinutes === opt.minutes ? ' is-active' : ''}`}
                  aria-pressed={defaultReminderMinutes === opt.minutes}
                  onClick={() => {
                    onChangeDefaultReminder(opt.minutes);
                    setShowReminderPicker(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </Row>
        <Row
          title="Libur & Cuti Bersama"
          subtitle={`SKB 3 Menteri (${region})`}
          right={
            <Toggle
              on={showHolidays}
              label="Libur & Cuti Bersama"
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                onToggleHolidays();
              }}
            />
          }
        />
        <Row
          title="Catatan Hari Islam"
          subtitle="Puasa sunnah & hari besar"
          right={
            <Toggle
              on={showIslamicNotes}
              label="Catatan Hari Islam"
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                onToggleIslamicNotes();
              }}
            />
          }
        />

        <button
          type="button"
          className="t-set-expand-btn"
          aria-expanded={showMoreNotif}
          onClick={() => setShowMoreNotif((v) => !v)}
        >
          <span>Opsi notifikasi lanjutan</span>
          <ChevronDown
            size={16}
            className={`t-set-expand-icon${showMoreNotif ? ' is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showMoreNotif && (
          <div className="t-set-advanced">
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
          </div>
        )}
      </Section>

      {/* 5. DATA & APLIKASI */}
      <Section label="Data & Aplikasi">
        <Row
          title="Ekspor & Impor (.ics)"
          subtitle="Cadangkan atau pulihkan jadwal"
          right={
            <div className="t-set-inline-actions">
              <button
                type="button"
                className="t-set-icon-btn"
                aria-label="Ekspor berkas .ics"
                onClick={() => {
                  triggerHaptic('confirm', hapticsEnabled);
                  exportEventsToIcs(events);
                  onToast(t.copiedToast);
                }}
              >
                <Download size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="t-set-icon-btn"
                aria-label="Impor berkas .ics"
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  fileRef.current?.click();
                }}
              >
                <Upload size={17} aria-hidden="true" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".ics,text/calendar"
                className="is-hidden"
                onChange={handleFileChange}
              />
            </div>
          }
        />

        <button
          type="button"
          className="t-set-row t-set-row-btn"
          onClick={() => {
            triggerHaptic('tick', hapticsEnabled);
            onOpenTrash();
          }}
        >
          <div className="t-set-row-main">
            <div className="t-set-row-text">
              <span className="t-set-row-title">Sampah</span>
              <span className="t-set-row-sub">
                {trashCount > 0 ? `${trashCount} item · simpan sementara 30 hari` : 'Simpan sementara 30 hari'}
              </span>
            </div>
            <span className="t-set-row-trailing">
              <Trash2 size={16} aria-hidden="true" />
              <ChevronRight size={18} aria-hidden="true" />
            </span>
          </div>
        </button>

        <button
          type="button"
          className="t-set-row t-set-row-btn"
          onClick={() => {
            triggerHaptic('tick', hapticsEnabled);
            onCheckUpdate();
          }}
        >
          <div className="t-set-row-main">
            <div className="t-set-row-text">
              <span className="t-set-row-title">Cek Pembaruan</span>
              <span className="t-set-row-sub is-accent">{updateSubtitle}</span>
            </div>
            <ChevronRight size={18} className="t-set-row-trailing" aria-hidden="true" />
          </div>
        </button>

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

        <button
          type="button"
          className="t-set-expand-btn"
          aria-expanded={showMoreApp}
          onClick={() => setShowMoreApp((v) => !v)}
        >
          <span>Detail penyimpanan &amp; riwayat versi</span>
          <ChevronDown
            size={16}
            className={`t-set-expand-icon${showMoreApp ? ' is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showMoreApp && (
          <div className="t-set-advanced">
            <Row
              title="Penyimpanan acara"
              subtitle={
                storageStatus === null
                  ? 'Memeriksa penyimpanan…'
                  : storageStatus.mode === 'sqlite'
                    ? `SQLite · ${storageStatus.eventCount} acara · ${storageStatus.calendarCount} kalender`
                    : storageStatus.mode === 'checking'
                      ? 'Memeriksa penyimpanan…'
                      : `Penyimpanan lokal · ${storageStatus.eventCount} acara · ${storageStatus.calendarCount} kalender`
              }
              subtitleAccent={storageStatus?.mode === 'sqlite'}
            >
              {storageStatus?.message ? (
                <p className="t-set-note" role="status">{storageStatus.message}</p>
              ) : null}
            </Row>
            <Row title={`Tanggalan v${APP_VERSION_NAME}`} subtitle="Offline-first · tanpa login, iklan, dan pelacakan">
              <div className="t-changelog">
                {WHATS_NEW.map((entry) => (
                  <div key={entry.version} className="t-changelog-entry">
                    <div className="t-changelog-head">
                      <span className="t-changelog-version">v{entry.version}</span>
                      {entry.version === APP_VERSION_NAME && (
                        <span className="t-changelog-badge">Terpasang</span>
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
          </div>
        )}
      </Section>
    </div>
  );
};
