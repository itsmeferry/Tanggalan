import React, { useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Globe,
  Info,
  LayoutGrid,
  Palette,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { HolidayRegion } from '../data/holidays';
import {
  LANGUAGE_GROUP_PRIMARY,
  LANGUAGE_GROUP_REGIONAL,
  LANGUAGE_OPTIONS,
  MONTH_NAMES,
  UI_TEXT,
  getHolidayRegionLabel,
  type LangCode,
  type LanguageOption,
} from '../data/i18n';
import type { GlobalThemeId, PaletteDefinition } from '../data/palettes';
import { getDaySummary, HIJRI_METHODS, type HijriMethod } from '../lib/calendarMath';
import { APP_VERSION_NAME } from '../lib/appVersion';
import {
  exportEventsToIcs,
  parseIcsEvents,
  type CalendarEvent,
} from '../lib/events';
import { loadUpdateCache, type UpdateStatus } from '../lib/updater';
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

/** TGL-048: Smooth rounded SVG chevron inside a soft circular pill. */
const AccordionHeader: React.FC<{
  label: string;
  open: boolean;
  onToggle: () => void;
}> = ({ label, open, onToggle }) => (
  <button
    type="button"
    className="t-set-expand-btn"
    aria-expanded={open}
    onClick={onToggle}
  >
    <span>{label}</span>
    <span className={`t-set-expand-pill${open ? ' is-open' : ''}`} aria-hidden="true">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9.5l6 6 6-6" />
      </svg>
    </span>
  </button>
);

/** TGL-048: GPU-friendly CSS grid-template-rows accordion (never display: none). */
const AccordionPanel: React.FC<{ open: boolean; children: React.ReactNode }> = ({
  open,
  children,
}) => (
  <div className={`t-accordion${open ? ' is-open' : ''}`} aria-hidden={!open}>
    <div className="t-accordion-inner">
      <div className="t-set-advanced">{children}</div>
    </div>
  </div>
);

/** TGL-043: Mini-calendar visual preview cards for Mode Layar (borderless, zero checkmarks). */
const ModeCardPreview: React.FC<{
  mode: ThemeMode;
  accent: string;
}> = ({ mode, accent }) => (
  <span className={`t-mode-preview is-${mode}`} aria-hidden="true">
    <span className="t-mode-half is-light-face">
      <span className="t-mode-bar" style={{ backgroundColor: accent }} />
      <span className="t-mode-grid">
        <i /><i /><i />
        <i className="is-dot" style={{ backgroundColor: accent }} /><i /><i />
      </span>
    </span>
    {mode === 'system' && (
      <span className="t-mode-half is-dark-face">
        <span className="t-mode-bar" style={{ backgroundColor: accent }} />
        <span className="t-mode-grid">
          <i /><i /><i />
          <i className="is-dot" style={{ backgroundColor: accent }} /><i /><i />
        </span>
      </span>
    )}
  </span>
);

const LanguageRowButton: React.FC<{
  opt: LanguageOption;
  active: boolean;
  activeLabel: string;
  onSelect: () => void;
}> = ({ opt, active, activeLabel, onSelect }) => (
  <button
    type="button"
    className={`t-lang-row${active ? ' is-active' : ''}`}
    aria-pressed={active}
    onClick={onSelect}
  >
    <span className="t-lang-badge">{opt.badge}</span>
    <span className="t-lang-copy">
      <span className="t-lang-name">{opt.label}</span>
      <span className="t-lang-note">{opt.nativeNote}</span>
    </span>
    {active && <span className="t-lang-active-pill">{activeLabel}</span>}
  </button>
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
  storageStatus,
}) => {
  const t = UI_TEXT[lang];
  const fileRef = useRef<HTMLInputElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [page, setPage] = useState<'main' | 'language' | 'about'>('main');
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [showMoreDisplay, setShowMoreDisplay] = useState(false);
  const [showMoreNotif, setShowMoreNotif] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const openPage = (next: 'main' | 'language' | 'about') => {
    setPage(next);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const today = useMemo(() => new Date(), []);
  const todaySummary = useMemo(
    () => getDaySummary(today, hijriMethod, hijriOffset, maghribRollover),
    [today, hijriMethod, hijriOffset, maghribRollover]
  );

  const activeLangOption = LANGUAGE_OPTIONS.find((o) => o.code === lang) ?? LANGUAGE_OPTIONS[0];
  const showHijri = layers.showHijri ?? layers.showHijriPasaran;
  const showPasaran = layers.showPasaran ?? layers.showHijriPasaran;

  const [calFlex, agendaFlex] = splitRatio === '50-50'
    ? [50, 50]
    : splitRatio === '90-10'
      ? [90, 10]
      : [70, 30];
  const ratioDesc = splitRatio === '50-50'
    ? t.ratio50Desc
    : splitRatio === '90-10'
      ? t.ratio90Desc
      : t.ratio70Desc;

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

  const latestWhatsNew = useMemo(
    () => WHATS_NEW.find((entry) => entry.version === APP_VERSION_NAME) ?? WHATS_NEW[0],
    []
  );
  const cachedUpdate = useMemo(() => loadUpdateCache(), [updateStatus?.lastCheckedAt]);
  const lastCheckedTs = updateStatus?.lastCheckedAt ?? cachedUpdate?.checkedAt ?? null;
  const lastCheckedLabel = useMemo(() => {
    if (!lastCheckedTs) return 'Belum dicek';
    try {
      return new Date(lastCheckedTs).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Baru saja';
    }
  }, [lastCheckedTs]);
  const hasNewUpdate =
    updateStatus?.phase === 'downloading' ||
    updateStatus?.phase === 'verifying' ||
    updateStatus?.phase === 'installer-opened' ||
    updateStatus?.phase === 'permission-needed';
  const aboutStatusLabel = hasNewUpdate ? 'Tersedia Pembaruan' : 'Sudah Versi Terbaru';
  const aboutSubtitle = `Versi v${APP_VERSION_NAME}`;

  const clampedOpacity = Math.max(20, Math.min(100, widgetOpacity));
  const previewBgRgb = isDark ? '24, 29, 39' : '255, 255, 255';
  const previewInk = isDark ? '#F1F5F9' : '#111827';
  const previewMuted = isDark ? '#AAB5C8' : '#5C6676';

  /* ---------------- TGL-044: Sub-halaman Bahasa gaya Nashira ---------------- */
  if (page === 'language') {
    return (
      <div className="t-set-shell">
        <div className="t-set-header-bar">
          <div className="t-set-header">
            <button
              type="button"
              className="t-set-back"
              aria-label={t.backLabel}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                openPage('main');
              }}
            >
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
            <h1 className="t-set-title">{t.language}</h1>
          </div>
        </div>

        <div ref={scrollRef} className="t-set-scroll">
          <div className="t-set t-set-subpage">
            <Section label={t.langGroupPrimary}>
              <div className="t-lang-list">
                {LANGUAGE_GROUP_PRIMARY.map((opt) => (
                  <LanguageRowButton
                    key={opt.code}
                    opt={opt}
                    active={lang === opt.code}
                    activeLabel={t.langActive}
                    onSelect={() => {
                      triggerHaptic('confirm', hapticsEnabled);
                      onChangeLang(opt.code);
                    }}
                  />
                ))}
              </div>
            </Section>

            <Section label={t.langGroupRegional}>
              <div className="t-lang-list">
                {LANGUAGE_GROUP_REGIONAL.map((opt) => (
                  <LanguageRowButton
                    key={opt.code}
                    opt={opt}
                    active={lang === opt.code}
                    activeLabel={t.langActive}
                    onSelect={() => {
                      triggerHaptic('confirm', hapticsEnabled);
                      onChangeLang(opt.code);
                    }}
                  />
                ))}
              </div>
            </Section>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- TGL-056: Sub-halaman Tentang Tanggalan (gaya Nashira, tanpa tombol cek) ---------------- */
  if (page === 'about') {
    const keyFeatures = [
      {
        icon: CalendarDays,
        text: 'Kalender Masehi, Hijriah (Kemenag / NU / Umm al-Qura), dan Jawa (Pasaran, Weton & Selapan) offline-first.',
      },
      {
        icon: Flag,
        text: 'Hari Libur Nasional & Cuti Bersama otomatis sesuai wilayah bahasa aktif (ID, MY, SG).',
      },
      {
        icon: LayoutGrid,
        text: 'Widget Layar Utama & Kunci (Bulanan, Hitung Mundur, dan Ikon 1×1 dinamis).',
      },
      {
        icon: Palette,
        text: '14 Palet Tema Nusantara, Mode Gelap kontras tinggi, dan ikon tanggal otomatis.',
      },
      {
        icon: RefreshCw,
        text: 'Sampah 30 hari, Ekspor/Impor .ics, serta Kalkulator Tanggal & Selamatan.',
      },
    ];

    return (
      <div className="t-set-shell">
        <div className="t-set-header-bar">
          <div className="t-set-header">
            <button
              type="button"
              className="t-set-back"
              aria-label={t.backLabel}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                openPage('main');
              }}
            >
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
            <h1 className="t-set-title">Tentang Tanggalan</h1>
          </div>
        </div>

        <div ref={scrollRef} className="t-set-scroll">
          <div className="t-set t-set-subpage t-about-page">
            {/* Card 1: Info Aplikasi & Pembaruan (tanpa tombol Cek Pembaruan Sekarang) */}
            <div className="t-about-card">
              <div className="t-about-hero">
                <span className="t-about-icon-box" aria-hidden="true">
                  <Download size={22} />
                </span>
                <div className="t-about-hero-copy">
                  <h2 className="t-about-card-title">Pembaruan Aplikasi</h2>
                  <p className="t-about-card-sub">Offline-first · Tanpa iklan &amp; pelacakan</p>
                </div>
                <span className={`t-about-status-pill${hasNewUpdate ? ' is-update' : ''}`}>
                  {aboutStatusLabel}
                </span>
              </div>

              <div className="t-about-meta">
                <div className="t-about-meta-row">
                  <span className="t-about-meta-label">Versi terpasang</span>
                  <span className="t-about-meta-value tabular-nums">v{APP_VERSION_NAME}</span>
                </div>
                <div className="t-about-meta-row">
                  <span className="t-about-meta-label">Terakhir dicek</span>
                  <span className="t-about-meta-value">{lastCheckedLabel}</span>
                </div>
              </div>

              {latestWhatsNew && (
                <div className="t-about-whatsnew">
                  <div className="t-about-whatsnew-head">
                    <span className="t-about-new-badge">BARU</span>
                    <span className="t-about-whatsnew-title">
                      Apa yang Baru (v{latestWhatsNew.version})
                    </span>
                  </div>
                  <ol className="t-about-whatsnew-list">
                    {latestWhatsNew.items.map((item, idx) => (
                      <li key={item} className="t-about-whatsnew-item">
                        <span className="t-about-step-num tabular-nums" aria-hidden="true">
                          {idx + 1}
                        </span>
                        <span className="t-about-step-text">{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Card 2: Fitur Utama Tanggalan */}
            <div className="t-about-card">
              <div className="t-about-section-head">
                <span className="t-about-section-icon" aria-hidden="true">
                  <BellRing size={18} />
                </span>
                <h2 className="t-about-card-title">Fitur Utama Tanggalan</h2>
              </div>
              <ul className="t-about-features">
                {keyFeatures.map(({ icon: Icon, text }) => (
                  <li key={text} className="t-about-feature-row">
                    <span className="t-about-feature-badge" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <span className="t-about-feature-text">{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="t-set-shell">
      <div className="t-set-header-bar">
        <div className="t-set-header">
          <button type="button" className="t-set-back" aria-label={t.backLabel} onClick={onBack}>
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
          <h1 className="t-set-title">{t.settingsTitle}</h1>
        </div>
      </div>

      <div ref={scrollRef} className="t-set-scroll">
        <div className="t-set">
          {/* 1. TEMA & IKON LAUNCHER (Hero Card) */}
      <ThemesAndIconsView
        lang={lang}
        globalTheme={globalTheme}
        activePalette={activePalette}
        selectedIconCode={selectedIconCode}
        hapticsEnabled={hapticsEnabled}
        onSelectPalette={onSelectPalette}
        onToggleNusantaraAuto={onToggleNusantaraAuto}
      />

      {/* 2. TAMPILAN */}
      <Section label={t.secDisplay}>
        {/* TGL-043: 3 Visual Mini-Calendar Cards for Mode Layar */}
        <div className="t-set-row">
          <div className="t-set-row-text">
            <span className="t-set-row-title">{t.modeScreen}</span>
          </div>
          <div className="t-mode-grid" role="group" aria-label={t.modeScreen}>
            {(
              [
                { id: 'light', label: t.modeLight },
                { id: 'dark', label: t.modeDark },
                { id: 'system', label: t.modeSystem },
              ] as { id: ThemeMode; label: string }[]
            ).map((opt) => {
              const active = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`t-mode-card${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onChangeThemeMode(opt.id);
                  }}
                >
                  <ModeCardPreview mode={opt.id} accent={activePalette.primary} />
                  <span className="t-mode-label">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Row title={t.weekStart}>
          <SegmentedPill<WeekStart>
            ariaLabel={t.weekStart}
            value={weekStart}
            options={[
              { id: 'mon', label: t.monday },
              { id: 'sun', label: t.sunday },
            ]}
            onChange={(next) => {
              triggerHaptic('tick', hapticsEnabled);
              onChangeWeekStart(next);
            }}
          />
        </Row>

        {/* TGL-044: Language row opening 2-group Nashira-style sub-page */}
        <button
          type="button"
          className="t-set-row t-set-row-btn"
          onClick={() => {
            triggerHaptic('tick', hapticsEnabled);
            openPage('language');
          }}
        >
          <div className="t-set-row-main">
            <div className="t-set-row-lead">
              <span className="t-set-lead-icon" aria-hidden="true">
                <Globe size={18} />
              </span>
              <div className="t-set-row-text">
                <span className="t-set-row-title">{t.language}</span>
                <span className="t-set-row-sub is-accent">{activeLangOption.label}</span>
              </div>
            </div>
            <ChevronRight size={18} className="t-set-row-trailing" aria-hidden="true" />
          </div>
        </button>

        <Row
          title={t.hijriLabel}
          subtitle={t.hijriDesc}
          right={
            <Toggle
              on={showHijri}
              label={t.hijriLabel}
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
          title={t.pasaranLabel}
          subtitle={t.pasaranDesc}
          right={
            <Toggle
              on={showPasaran}
              label={t.pasaranLabel}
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

        <AccordionHeader
          label={t.advancedDisplay}
          open={showMoreDisplay}
          onToggle={() => {
            triggerHaptic('tick', hapticsEnabled);
            setShowMoreDisplay((v) => !v);
          }}
        />

        <AccordionPanel open={showMoreDisplay}>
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
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onChangeHijriOffset(off);
                  }}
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

          {/* TGL-047: Live Split-Screen Preview for Rasio Layar Lebar */}
          <Row title={t.splitRatio} subtitle={ratioDesc} subtitleAccent>
            <div className="t-set-chips">
              {(['50-50', '70-30', '90-10'] as SplitRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  className={`t-option-pill tabular-nums${splitRatio === ratio ? ' is-active' : ''}`}
                  aria-pressed={splitRatio === ratio}
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onChangeSplitRatio(ratio);
                  }}
                >
                  {ratio.replace('-', ':')}
                </button>
              ))}
            </div>
            <div className="t-split-preview" aria-hidden="true">
              <div className="t-split-pane is-calendar" style={{ flex: calFlex }}>
                <span className="t-split-pane-label">{t.calendarLabel}</span>
                <span className="t-split-pane-pct tabular-nums">{calFlex}%</span>
              </div>
              <div className="t-split-pane is-agenda" style={{ flex: agendaFlex }}>
                <span className="t-split-pane-label">
                  {agendaFlex >= 25 ? t.agendaLabel : '·'}
                </span>
                {agendaFlex >= 25 && (
                  <span className="t-split-pane-pct tabular-nums">{agendaFlex}%</span>
                )}
              </div>
            </div>
          </Row>

          {/* TGL-045: Read-only Automatic Holiday Region */}
          <Row
            title={t.autoHoliday}
            subtitle={getHolidayRegionLabel(region)}
            right={<span className="t-set-readonly-pill">{region}</span>}
          />

          {/* TGL-046: Read-only Automatic Local GPS Weather */}
          <Row
            title={t.autoWeather}
            subtitle={t.autoWeatherDesc}
            right={<span className="t-set-readonly-pill">GPS</span>}
          />
        </AccordionPanel>
      </Section>

      {/* 3. WIDGET BERANDA */}
      <Section label={t.secWidget}>
        <div className="t-widget-card">
          <div className="t-widget-slider-head">
            <div className="t-set-row-text">
              <span className="t-set-row-title">{t.widgetOpacity}</span>
              <span className="t-set-row-sub">{t.widgetSub}</span>
            </div>
            <span className="t-widget-pct tabular-nums">{clampedOpacity}%</span>
          </div>

          <input
            type="range"
            className="t-widget-range"
            min={20}
            max={100}
            step={1}
            aria-label={t.widgetOpacity}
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
      <Section label={t.secNotif}>
        <Row
          title={t.defaultReminder}
          subtitle={t.defaultReminderDesc}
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
          <AccordionPanel open={showReminderPicker}>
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
          </AccordionPanel>
        </Row>
        <Row
          title={t.holidaysToggle}
          subtitle={getHolidayRegionLabel(region)}
          right={
            <Toggle
              on={showHolidays}
              label={t.holidaysToggle}
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                onToggleHolidays();
              }}
            />
          }
        />
        <Row
          title={t.islamicNotesToggle}
          subtitle={t.islamicNotesDesc}
          right={
            <Toggle
              on={showIslamicNotes}
              label={t.islamicNotesToggle}
              onToggle={() => {
                triggerHaptic('tick', hapticsEnabled);
                onToggleIslamicNotes();
              }}
            />
          }
        />

        <AccordionHeader
          label={t.advancedNotif}
          open={showMoreNotif}
          onToggle={() => {
            triggerHaptic('tick', hapticsEnabled);
            setShowMoreNotif((v) => !v);
          }}
        />

        <AccordionPanel open={showMoreNotif}>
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
        </AccordionPanel>
      </Section>

      {/* 5. DATA & APLIKASI */}
      <Section label={t.secData}>
        <Row
          title={t.exportImport}
          subtitle={t.exportImportDesc}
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
              <span className="t-set-row-title">{t.trash}</span>
              <span className="t-set-row-sub">
                {trashCount > 0 ? `${trashCount} item · ${t.trashDesc}` : t.trashDesc}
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
            openPage('about');
          }}
        >
          <div className="t-set-row-main">
            <div className="t-set-row-lead">
              <span className="t-set-lead-icon" aria-hidden="true">
                <Info size={18} />
              </span>
              <div className="t-set-row-text">
                <span className="t-set-row-title">Tentang Tanggalan</span>
                <span className="t-set-row-sub is-accent tabular-nums">{aboutSubtitle}</span>
              </div>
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
      </Section>
        </div>
      </div>
    </div>
  );
};
