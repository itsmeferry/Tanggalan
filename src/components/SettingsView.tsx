import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { HOLIDAY_REGIONS, type HolidayRegion } from '../data/holidays';
import { LANGUAGE_OPTIONS, UI_TEXT, type LangCode } from '../data/i18n';
import type { GlobalThemeId, PaletteDefinition } from '../data/palettes';
import { HIJRI_METHODS, type HijriMethod } from '../lib/calendarMath';
import { APP_VERSION_NAME } from '../lib/appVersion';
import { exportEventsToIcs, parseIcsEvents, type CalendarEvent } from '../lib/events';
import type { UpdateStatus } from '../lib/updater';
import { triggerHaptic } from '../lib/haptics';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { DisplayLayers } from './CalendarGrid';
import { ThemesAndIconsView } from './ThemesAndIconsView';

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
  onImportEvents: (newEvents: CalendarEvent[]) => void;
  onToast: (msg: string) => void;
}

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
  onImportEvents,
  onToast,
}) => {
  const t = UI_TEXT[lang];
  const fileRef = useRef<HTMLInputElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const parsed = parseIcsEvents(content);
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

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Flag-Free Language Selector (regional first) + Holiday Region */}
        <section className="t-card flex flex-col gap-4">
          <div>
            <h2 className="font-display font-bold text-base mb-2">{t.language}</h2>
            <div className="flex flex-col gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    className="t-card-tonal border-0 cursor-pointer flex items-center justify-between text-left"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--t-primary)',
                            color: 'var(--t-on-primary)',
                          }
                        : undefined
                    }
                    onClick={() => {
                      triggerHaptic('tick', hapticsEnabled);
                      onChangeLang(opt.code);
                    }}
                  >
                    <span className="font-display font-semibold text-sm">{opt.label}</span>
                    <span className="text-xs opacity-80">{opt.nativeNote}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--t-divider)', paddingTop: 14 }}>
            <h2 className="font-display font-bold text-base mb-2">{t.region}</h2>
            <div className="flex flex-wrap gap-2">
              {HOLIDAY_REGIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`t-option-pill ${region === r.id ? 'is-active' : ''}`}
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onChangeRegion(r.id);
                  }}
                >
                  {r.id} · {r.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Hijri Calculation Methods + Offset + Maghrib Rollover */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">{t.hijriMethod}</h2>
          <div className="flex flex-wrap gap-2">
            {HIJRI_METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`t-option-pill ${hijriMethod === m.id ? 'is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onChangeHijriMethod(m.id);
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
            {HIJRI_METHODS.find((m) => m.id === hijriMethod)?.desc}
          </p>

          <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--t-on-surface-muted)' }}>
              {t.hijriOffset}
            </span>
            <div className="flex gap-1.5">
              {[-2, -1, 0, 1, 2].map((off) => (
                <button
                  key={off}
                  type="button"
                  className={`t-option-pill tabular-nums ${hijriOffset === off ? 'is-active-tonal' : ''}`}
                  style={{ minHeight: 36, minWidth: 44, padding: '4px 10px', fontSize: '0.8rem' }}
                  onClick={() => onChangeHijriOffset(off)}
                >
                  {off > 0 ? `+${off}` : off}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className={`t-option-pill justify-between w-full ${maghribRollover ? 'is-active-tonal' : ''}`}
            onClick={onToggleMaghrib}
          >
            <span>{t.maghribRollover}</span>
            <span className="text-xs opacity-80">{maghribRollover ? 'Aktif' : 'Nonaktif'}</span>
          </button>
        </section>

        {/* Display Layers, Notifications & Preferences */}
        <section className="t-card flex flex-col gap-3">
          <h2 className="font-display font-bold text-base">{t.displayLayers}</h2>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              className={`t-option-pill justify-between w-full ${layers.showHijriPasaran ? 'is-active-tonal' : ''}`}
              onClick={() =>
                onChangeLayers({ ...layers, showHijriPasaran: !layers.showHijriPasaran })
              }
            >
              <span>Label Hijriah–Pasaran (17 Wage)</span>
              <span className="text-xs opacity-80">{layers.showHijriPasaran ? 'Tampil' : 'Sembunyi'}</span>
            </button>

            <button
              type="button"
              className={`t-option-pill justify-between w-full ${layers.showFastingDots ? 'is-active-tonal' : ''}`}
              onClick={() =>
                onChangeLayers({ ...layers, showFastingDots: !layers.showFastingDots })
              }
            >
              <span>Penanda Puasa Sunnah &amp; Ayyamul Bidh</span>
              <span className="text-xs opacity-80">{layers.showFastingDots ? 'Tampil' : 'Sembunyi'}</span>
            </button>

            <button
              type="button"
              className={`t-option-pill justify-between w-full ${layers.showHolidayLabels ? 'is-active-tonal' : ''}`}
              onClick={() =>
                onChangeLayers({ ...layers, showHolidayLabels: !layers.showHolidayLabels })
              }
            >
              <span>Penanda Libur Nasional &amp; Cuti</span>
              <span className="text-xs opacity-80">{layers.showHolidayLabels ? 'Tampil' : 'Sembunyi'}</span>
            </button>

            <button
              type="button"
              className={`t-option-pill justify-between w-full ${layers.highlightFullDayEvents ? 'is-active-tonal' : ''}`}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                onChangeLayers({
                  ...layers,
                  highlightFullDayEvents: !layers.highlightFullDayEvents,
                });
              }}
            >
              <span>{t.highlightFullDay}</span>
              <span className="text-xs opacity-80">
                {layers.highlightFullDayEvents ? 'Aktif' : 'Nonaktif'}
              </span>
            </button>

            <button
              type="button"
              className={`t-option-pill justify-between w-full ${dailySummaryEnabled ? 'is-active-tonal' : ''}`}
              onClick={onToggleDailySummary}
            >
              <span>{t.dailySummaryNotif} (06:30)</span>
              <span className="text-xs opacity-80">{dailySummaryEnabled ? 'Aktif' : 'Nonaktif'}</span>
            </button>

            <button
              type="button"
              className={`t-option-pill justify-between w-full ${isDark ? 'is-active-tonal' : ''}`}
              onClick={onToggleDark}
            >
              <span>{t.darkMode}</span>
              <span className="text-xs opacity-80">{isDark ? 'Aktif' : 'Terang'}</span>
            </button>

            <button
              type="button"
              className={`t-option-pill justify-between w-full ${hapticsEnabled ? 'is-active-tonal' : ''}`}
              onClick={onToggleHaptics}
            >
              <span>{t.haptics}</span>
              <span className="text-xs opacity-80">{hapticsEnabled ? 'Aktif' : 'Nonaktif'}</span>
            </button>
          </div>
        </section>

        {/* Adaptive Split, .ics Backup, PWA Install & Version */}
        <section className="t-card flex flex-col gap-4">
          <div>
            <h2 className="font-display font-bold text-base">{t.splitRatio}</h2>
            <div className="flex gap-2 mt-2">
              {(['50-50', '70-30', '90-10'] as SplitRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  className={`t-option-pill tabular-nums flex-1 ${splitRatio === ratio ? 'is-active' : ''}`}
                  onClick={() => onChangeSplitRatio(ratio)}
                >
                  {ratio.replace('-', ':')}
                </button>
              ))}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--t-divider)', paddingTop: 14 }}>
            <h2 className="font-display font-bold text-base mb-2">Backup &amp; Sinkronisasi .ics</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="t-option-pill"
                onClick={() => {
                  exportEventsToIcs(events);
                  onToast(t.copiedToast);
                }}
              >
                <Download size={16} />
                {t.exportIcs} ({events.length})
              </button>
              <button
                type="button"
                className="t-option-pill"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={16} />
                {t.importIcs}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".ics,text/calendar"
                className="is-hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>

          {!isInstalled && (isInstallable || isIOS) && (
            <div style={{ borderTop: '1px solid var(--t-divider)', paddingTop: 14 }}>
              <button
                type="button"
                className="t-btn-primary w-full"
                onClick={() => (isInstallable ? install() : setShowIOSGuide(!showIOSGuide))}
              >
                {t.installApp}
              </button>
              {showIOSGuide && (
                <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--t-on-surface-muted)' }}>
                  Ketuk tombol Bagikan di Safari, lalu pilih Tambahkan ke Layar Utama.
                </p>
              )}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--t-divider)', paddingTop: 14 }}>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--t-on-surface-muted)' }}>
              Pintasan papan ketik: Panah kiri/kanan (pindah bulan), T (hari ini), N (tambah acara),
              Y (ikhtisar tahun), H (libur), C (alat hitung), S (setelan), D (mode gelap).
            </p>
            <p className="text-xs mt-2 opacity-80" style={{ color: 'var(--t-on-surface-muted)' }}>
              Tanggalan v{APP_VERSION_NAME} · com.tanggalan.fsw · 100% offline-first
            </p>
            {/* Status pembaruan otomatis (tanpa tombol download/install:
                cek + unduh + installer berjalan sendiri saat aplikasi dibuka) */}
            <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--t-on-surface-muted)' }}>
              Pembaruan otomatis:{' '}
              {updateStatus === null
                ? 'aktif di aplikasi Android, dicek setiap aplikasi dibuka.'
                : updateStatus.phase === 'up-to-date'
                  ? `sudah versi terbaru (v${updateStatus.currentVersion}).`
                  : updateStatus.message ??
                    `versi terbaru v${updateStatus.latestVersion ?? updateStatus.currentVersion}.`}
              {updateStatus?.lastCheckedAt
                ? ` Terakhir dicek ${new Date(updateStatus.lastCheckedAt).toLocaleString('id-ID')}.`
                : ''}
            </p>
          </div>
        </section>
      </div>

      {/* S07 Theme & 14-Icon Studio embedded inside S08 Settings */}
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
  );
};
