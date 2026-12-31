import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { CalendarGrid, type DisplayLayers } from './components/CalendarGrid';
import { CalculatorsView } from './components/CalculatorsView';
import { DayDetailPanel } from './components/DayDetailPanel';
import { HolidaysView } from './components/HolidaysView';
import { IslamicNotesCard } from './components/IslamicNotesCard';
import { QuickAddModal } from './components/QuickAddModal';
import { RegionalMotif } from './components/RegionalMotif';
import { SearchModal } from './components/SearchModal';
import { SettingsView, type SplitRatio } from './components/SettingsView';
import { YearOverviewView } from './components/YearOverviewView';
import { formatDateKey, getHolidaysForDate, type HolidayRegion } from './data/holidays';
import { MONTH_NAMES, UI_TEXT, type LangCode } from './data/i18n';
import {
  buildCssVariables,
  getActivePalette,
  getPaletteByCode,
  type GlobalThemeId,
} from './data/palettes';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { getDaySummary, type HijriMethod } from './lib/calendarMath';
import {
  getEventsForDate,
  loadEvents,
  saveEventsDebounced,
  type CalendarEvent,
} from './lib/events';
import { triggerHaptic } from './lib/haptics';
import { syncDynamicFavicon } from './lib/icons';

type ActiveTab = 'calendar' | 'year' | 'holidays' | 'tools' | 'settings';

const PREFS_KEY = 'tanggalan_prefs_v2';

interface SavedPrefs {
  lang: LangCode;
  region: HolidayRegion;
  globalTheme: GlobalThemeId;
  selectedIconCode: string | null;
  widgetOpacity: number;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  isDark: boolean;
  hapticsEnabled: boolean;
  dailySummaryEnabled: boolean;
  splitRatio: SplitRatio;
  layers: DisplayLayers;
}

const DEFAULT_PREFS: SavedPrefs = {
  lang: 'id',
  region: 'ID',
  globalTheme: 'nusantara',
  selectedIconCode: null,
  widgetOpacity: 92,
  hijriMethod: 'kemenag',
  hijriOffset: 0,
  maghribRollover: false,
  isDark: false,
  hapticsEnabled: true,
  dailySummaryEnabled: true,
  splitRatio: '70-30',
  layers: {
    showHijriPasaran: true,
    showFastingDots: true,
    showHolidayLabels: true,
    highlightFullDayEvents: false,
  },
};

function loadPrefs(): SavedPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      layers: { ...DEFAULT_PREFS.layers, ...(parsed.layers ?? {}) },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(today), [today]);

  const [prefs, setPrefs] = useState<SavedPrefs>(loadPrefs);
  const [events, setEvents] = useState<CalendarEvent[]>(loadEvents);
  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const t = UI_TEXT[prefs.lang];
  const selectedDateKey = formatDateKey(selectedDate);

  useEffect(() => {
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignore in non-SW environments
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      } catch {
        // Ignore quota errors
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [prefs]);

  useEffect(() => {
    saveEventsDebounced(events);
  }, [events]);

  const activePalette = useMemo(
    () => getActivePalette(prefs.globalTheme, viewMonth),
    [prefs.globalTheme, viewMonth]
  );

  const iconPalette = useMemo(
    () => (prefs.selectedIconCode ? getPaletteByCode(prefs.selectedIconCode) : activePalette),
    [prefs.selectedIconCode, activePalette]
  );

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const vars = buildCssVariables(activePalette, prefs.isDark);
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, v);
    }
    syncDynamicFavicon(iconPalette);
  }, [activePalette, iconPalette, prefs.isDark]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 2400);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  const handleChangeMonth = useCallback(
    (delta: number) => {
      setViewMonth((prevMonth) => {
        const nextDate = new Date(viewYear, prevMonth + delta, 1);
        setViewYear(nextDate.getFullYear());
        return nextDate.getMonth();
      });
    },
    [viewYear]
  );

  const handleJumpToday = useCallback(() => {
    triggerHaptic('tick', prefs.hapticsEnabled);
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(now);
    setActiveTab('calendar');
  }, [prefs.hapticsEnabled]);

  const handleJumpToDate = useCallback(
    (date: Date) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      setViewYear(date.getFullYear());
      setViewMonth(date.getMonth());
      setSelectedDate(date);
      setActiveTab('calendar');
    },
    [prefs.hapticsEnabled]
  );

  const handleSelectDate = useCallback(
    (date: Date) => {
      setSelectedDate(date);
      if (date.getMonth() !== viewMonth || date.getFullYear() !== viewYear) {
        setViewYear(date.getFullYear());
        setViewMonth(date.getMonth());
      }
      if (window.innerWidth < 1024) {
        setMobileDetailOpen(true);
      }
    },
    [viewMonth, viewYear]
  );

  const handleOpenCreate = useCallback(() => {
    triggerHaptic('tick', prefs.hapticsEnabled);
    setEditingEvent(null);
    setEditorOpen(true);
  }, [prefs.hapticsEnabled]);

  const handleOpenEdit = useCallback((ev: CalendarEvent) => {
    setEditingEvent(ev);
    setMobileDetailOpen(false);
    setEditorOpen(true);
  }, []);

  const handleSaveEvent = useCallback(
    (ev: CalendarEvent, isEdit: boolean) => {
      setEvents((prev) =>
        isEdit ? prev.map((item) => (item.id === ev.id ? ev : item)) : [...prev, ev]
      );
      showToast(isEdit ? t.updatedToast : t.savedToast);
    },
    [showToast, t.savedToast, t.updatedToast]
  );

  const handleDeleteEvent = useCallback(
    (id: string) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      showToast(t.deletedToast);
    },
    [prefs.hapticsEnabled, showToast, t.deletedToast]
  );

  const handleRescheduleEvent = useCallback(
    (eventId: string, newDateKey: string) => {
      setEvents((prev) =>
        prev.map((ev) => (ev.id === eventId ? { ...ev, date: newDateKey } : ev))
      );
      showToast(t.movedToast);
    },
    [showToast, t.movedToast]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (e.key === 'Escape') {
        setEditorOpen(false);
        setMobileDetailOpen(false);
        setSearchOpen(false);
        return;
      }
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (k === 'arrowleft') handleChangeMonth(-1);
      else if (k === 'arrowright') handleChangeMonth(1);
      else if (k === 't') handleJumpToday();
      else if (k === 'n') {
        e.preventDefault();
        handleOpenCreate();
      } else if (k === 'y') setActiveTab('year');
      else if (k === 'h') setActiveTab('holidays');
      else if (k === 'c') setActiveTab('tools');
      else if (k === 's') setActiveTab('settings');
      else if (k === 'd') setPrefs((p) => ({ ...p, isDark: !p.isDark }));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChangeMonth, handleJumpToday, handleOpenCreate]);

  const selectedSummary = useMemo(
    () => getDaySummary(selectedDate, prefs.hijriMethod, prefs.hijriOffset, prefs.maghribRollover),
    [selectedDate, prefs.hijriMethod, prefs.hijriOffset, prefs.maghribRollover]
  );

  const selectedEvents = useMemo(
    () => getEventsForDate(events, selectedDateKey),
    [events, selectedDateKey]
  );

  const currentMonthHolidays = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const list: { date: string; name: string; type: 'national' | 'cuti' }[] = [];
    for (let d = 1; d <= 31; d++) {
      const key = `${prefix}${String(d).padStart(2, '0')}`;
      for (const h of getHolidaysForDate(key, prefs.region)) {
        list.push(h);
      }
    }
    return list;
  }, [viewYear, viewMonth, prefs.region]);

  const monthName = MONTH_NAMES[prefs.lang][viewMonth];
  const monthNumeral = String(viewMonth + 1).padStart(2, '0');
  const midMonthSummary = useMemo(
    () =>
      getDaySummary(
        new Date(viewYear, viewMonth, 15),
        prefs.hijriMethod,
        prefs.hijriOffset,
        prefs.maghribRollover
      ),
    [viewYear, viewMonth, prefs.hijriMethod, prefs.hijriOffset, prefs.maghribRollover]
  );

  // 5 Destinations for Dynamic Expanding Pill Bottom Navbar
  const navItems: {
    id: ActiveTab;
    label: string;
    renderIcon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      id: 'calendar',
      label: t.navCalendar,
      renderIcon: (active) => (
        <CalendarIcon size={20} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
    {
      id: 'year',
      label: t.navYear,
      renderIcon: (active) => (
        <CalendarDays size={20} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
    {
      id: 'holidays',
      label: t.navHolidays,
      renderIcon: (active) => (
        <Sparkles size={20} strokeWidth={active ? 2.4 : 1.9} fill={active ? 'currentColor' : 'none'} />
      ),
    },
    {
      id: 'tools',
      label: t.navTools,
      renderIcon: (active) => (
        <Calculator size={20} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
    {
      id: 'settings',
      label: t.navSettings,
      renderIcon: (active) => (
        <Settings size={20} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
  ];

  return (
    <div className="t-app-shell">
      {/* Strict 3-Zone Sticky Header using shared .floating-blur */}
      <header className="t-topbar floating-blur">
        <a
          href="#top"
          className="font-display font-extrabold text-lg tracking-tight whitespace-nowrap shrink-0"
          style={{ color: 'var(--t-primary)', textDecoration: 'none' }}
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('calendar');
          }}
        >
          Tanggalan
        </a>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Navigasi utama">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="border-0 bg-transparent cursor-pointer font-display text-sm whitespace-nowrap shrink-0 py-1.5 transition-colors"
                style={{
                  color: active ? 'var(--t-primary)' : 'var(--t-on-surface-muted)',
                  fontWeight: active ? 700 : 500,
                }}
                onClick={() => {
                  triggerHaptic('tick', prefs.hapticsEnabled);
                  setActiveTab(item.id);
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="t-btn-primary"
          style={{ minHeight: 38, padding: '6px 16px', fontSize: '0.82rem' }}
          onClick={handleJumpToday}
        >
          {t.today}
        </button>
      </header>

      <main className="t-main-container">
        {activeTab === 'calendar' && (
          <div className={`t-split-grid ratio-${prefs.splitRatio}`}>
            <div className="min-w-0 flex flex-col">
              {/* Expressive Month Hero Header */}
              <section className="t-month-hero flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="t-month-numeral">{monthNumeral}</span>
                    <div className="flex flex-col gap-1.5">
                      <span className="t-month-pill">{monthName}</span>
                      <span
                        className="text-xs font-medium tabular-nums px-1"
                        style={{ color: 'var(--t-on-surface-muted)' }}
                      >
                        {viewYear} · {midMonthSummary.hijri.monthName} {midMonthSummary.hijri.year} H ·{' '}
                        {midMonthSummary.javanese.sasiName} {midMonthSummary.javanese.year}
                      </span>
                    </div>
                  </div>

                  <div className="t-accent-bar" aria-hidden="true">
                    <span className="t-accent-seg-primary" />
                    <span className="t-accent-seg-container" />
                    <span className="t-accent-seg-tertiary" />
                  </div>

                  <div className="flex items-center gap-2 mt-4 flex-wrap">
                    <button
                      type="button"
                      className="t-icon-btn"
                      aria-label="Bulan sebelumnya"
                      onClick={() => {
                        triggerHaptic('swipe', prefs.hapticsEnabled);
                        handleChangeMonth(-1);
                      }}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      className="t-option-pill is-active-tonal"
                      style={{ minHeight: 40, padding: '6px 16px', fontSize: '0.82rem' }}
                      onClick={handleJumpToday}
                    >
                      {t.today}
                    </button>
                    <button
                      type="button"
                      className="t-icon-btn"
                      aria-label="Bulan berikutnya"
                      onClick={() => {
                        triggerHaptic('swipe', prefs.hapticsEnabled);
                        handleChangeMonth(1);
                      }}
                    >
                      <ChevronRight size={18} />
                    </button>
                    <button
                      type="button"
                      className="t-icon-btn"
                      aria-label={t.searchTitle}
                      onClick={() => {
                        triggerHaptic('tick', prefs.hapticsEnabled);
                        setSearchOpen(true);
                      }}
                    >
                      <Search size={18} />
                    </button>
                    <span
                      className="text-xs font-medium ml-1 hidden sm:inline"
                      style={{ color: 'var(--t-on-surface-muted)' }}
                    >
                      {activePalette.region} · {prefs.region}
                    </span>
                  </div>
                </div>

                <div className="hidden sm:block">
                  <RegionalMotif palette={activePalette} size={96} />
                </div>
              </section>

              {/* 3-Month Virtualized Swipeable Calendar Grid */}
              <CalendarGrid
                year={viewYear}
                month={viewMonth}
                selectedDateKey={selectedDateKey}
                todayKey={todayKey}
                lang={prefs.lang}
                region={prefs.region}
                hijriMethod={prefs.hijriMethod}
                hijriOffset={prefs.hijriOffset}
                maghribRollover={prefs.maghribRollover}
                events={events}
                layers={prefs.layers}
                hapticsEnabled={prefs.hapticsEnabled}
                onSelectDate={handleSelectDate}
                onChangeMonth={handleChangeMonth}
                onRescheduleEvent={handleRescheduleEvent}
              />

              {/* Month Holidays & Cuti Bersama Strip */}
              {currentMonthHolidays.length > 0 && (
                <section className="t-card mt-4">
                  <h2 className="font-display font-bold text-sm mb-3">
                    {monthName} {viewYear} · Libur &amp; Cuti Bersama ({prefs.region})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentMonthHolidays.map((h) => {
                      const dNum = Number(h.date.split('-')[2]);
                      return (
                        <button
                          key={`${h.date}-${h.name}`}
                          type="button"
                          className="t-card-tonal border-0 cursor-pointer flex items-center gap-3 text-left"
                          style={{
                            backgroundColor:
                              h.type === 'national' ? 'var(--t-holiday-chip)' : 'var(--t-cuti-chip)',
                            color:
                              h.type === 'national' ? 'var(--t-holiday-ink)' : 'var(--t-cuti-ink)',
                          }}
                          onClick={() => {
                            const [y, m, d] = h.date.split('-').map(Number);
                            handleSelectDate(new Date(y, m - 1, d));
                          }}
                        >
                          <span className="font-display font-extrabold text-xl tabular-nums min-w-[32px]">
                            {String(dNum).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs truncate">{h.name}</div>
                            <div className="text-[11px] opacity-80">
                              {h.type === 'national' ? t.holidays : t.cutiBersama}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* "Catatan Penting Hari Islam" Card on S01 */}
              <IslamicNotesCard
                year={viewYear}
                month={viewMonth}
                lang={prefs.lang}
                hijriMethod={prefs.hijriMethod}
                hijriOffset={prefs.hijriOffset}
                maghribRollover={prefs.maghribRollover}
                onSelectDate={handleSelectDate}
              />
            </div>

            {/* Adaptive Desktop Right Column: Live Day Detail Inspector */}
            <aside className="hidden lg:block t-card sticky top-20">
              <DayDetailPanel
                summary={selectedSummary}
                palette={activePalette}
                lang={prefs.lang}
                region={prefs.region}
                events={selectedEvents}
                hapticsEnabled={prefs.hapticsEnabled}
                onAddEvent={handleOpenCreate}
                onEditEvent={handleOpenEdit}
                onDeleteEvent={handleDeleteEvent}
                onToast={showToast}
              />
            </aside>
          </div>
        )}

        {activeTab === 'year' && (
          <YearOverviewView
            year={viewYear}
            todayKey={todayKey}
            lang={prefs.lang}
            region={prefs.region}
            globalTheme={prefs.globalTheme}
            onChangeYear={setViewYear}
            onSelectMonth={(mIdx) => {
              setViewMonth(mIdx);
              setActiveTab('calendar');
            }}
            onSelectDate={handleJumpToDate}
          />
        )}

        {activeTab === 'holidays' && (
          <HolidaysView
            year={viewYear}
            lang={prefs.lang}
            region={prefs.region}
            onChangeRegion={(region) => {
              setPrefs((p) => ({ ...p, region }));
              showToast(`Wilayah libur: ${region}`);
            }}
            onJumpToDate={handleJumpToDate}
          />
        )}

        {activeTab === 'tools' && (
          <CalculatorsView
            lang={prefs.lang}
            region={prefs.region}
            hijriMethod={prefs.hijriMethod}
            onJumpToDate={handleJumpToDate}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            lang={prefs.lang}
            region={prefs.region}
            globalTheme={prefs.globalTheme}
            activePalette={activePalette}
            selectedIconCode={prefs.selectedIconCode}
            widgetOpacity={prefs.widgetOpacity}
            hijriMethod={prefs.hijriMethod}
            hijriOffset={prefs.hijriOffset}
            maghribRollover={prefs.maghribRollover}
            layers={prefs.layers}
            splitRatio={prefs.splitRatio}
            isDark={prefs.isDark}
            hapticsEnabled={prefs.hapticsEnabled}
            dailySummaryEnabled={prefs.dailySummaryEnabled}
            events={events}
            onChangeLang={(lang) => {
              setPrefs((p) => ({ ...p, lang }));
              showToast(
                lang === 'jv'
                  ? 'Basa Jawa aktif'
                  : lang === 'id'
                  ? 'Bahasa Indonesia aktif'
                  : 'English active'
              );
            }}
            onChangeRegion={(region) => {
              setPrefs((p) => ({ ...p, region }));
              showToast(`Wilayah libur: ${region}`);
            }}
            onSelectTheme={(id) => {
              setPrefs((p) => ({ ...p, globalTheme: id, selectedIconCode: null }));
              showToast(`Tema ${id.replace('_', ' ')} aktif`);
            }}
            onSelectIconCode={(code) => {
              setPrefs((p) => ({ ...p, selectedIconCode: code }));
              showToast(code ? `Ikon palet ${code} aktif` : 'Ikon mengikuti tema otomatis');
            }}
            onChangeWidgetOpacity={(widgetOpacity) =>
              setPrefs((p) => ({ ...p, widgetOpacity }))
            }
            onChangeHijriMethod={(hijriMethod) => setPrefs((p) => ({ ...p, hijriMethod }))}
            onChangeHijriOffset={(hijriOffset) => setPrefs((p) => ({ ...p, hijriOffset }))}
            onToggleMaghrib={() =>
              setPrefs((p) => ({ ...p, maghribRollover: !p.maghribRollover }))
            }
            onChangeLayers={(layers) => setPrefs((p) => ({ ...p, layers }))}
            onChangeSplitRatio={(splitRatio) => setPrefs((p) => ({ ...p, splitRatio }))}
            onToggleDark={() => setPrefs((p) => ({ ...p, isDark: !p.isDark }))}
            onToggleHaptics={() => setPrefs((p) => ({ ...p, hapticsEnabled: !p.hapticsEnabled }))}
            onToggleDailySummary={() => {
              setPrefs((p) => {
                const next = !p.dailySummaryEnabled;
                showToast(
                  next
                    ? 'Ringkasan harian pagi (06:30) aktif'
                    : 'Ringkasan harian pagi dimatikan'
                );
                return { ...p, dailySummaryEnabled: next };
              });
            }}
            onImportEvents={(incoming) => setEvents((prev) => [...prev, ...incoming])}
            onToast={showToast}
          />
        )}
      </main>

      {/* Dynamic Expanding Pill Bottom Navbar (5 items, dark pill container, shared .floating-blur) */}
      <nav className="t-pill-dock floating-blur" aria-label="Navigasi utama mengambang">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`t-pill-tab ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              onClick={() => {
                triggerHaptic('tick', prefs.hapticsEnabled);
                setActiveTab(item.id);
              }}
            >
              {item.renderIcon(active)}
              <span className="t-pill-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Detached Floating '+' Action Button (FAB) */}
      <button
        type="button"
        className="t-detached-fab floating-blur"
        aria-label={t.addEvent}
        onClick={handleOpenCreate}
      >
        <Plus size={26} strokeWidth={2.5} />
      </button>

      {/* Mobile Day Detail Bottom Sheet */}
      {mobileDetailOpen && (
        <div
          className="t-sheet-backdrop floating-blur lg:hidden"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDetailOpen(false);
          }}
        >
          <div className="t-sheet-panel">
            <div
              className="mx-auto mb-3 rounded-full"
              style={{ width: 40, height: 5, backgroundColor: 'var(--t-surface-muted)' }}
              aria-hidden="true"
            />
            <DayDetailPanel
              summary={selectedSummary}
              palette={activePalette}
              lang={prefs.lang}
              region={prefs.region}
              events={selectedEvents}
              hapticsEnabled={prefs.hapticsEnabled}
              onAddEvent={() => {
                setMobileDetailOpen(false);
                handleOpenCreate();
              }}
              onEditEvent={handleOpenEdit}
              onDeleteEvent={handleDeleteEvent}
              onClose={() => setMobileDetailOpen(false)}
              onToast={showToast}
            />
          </div>
        </div>
      )}

      {/* Search Modal with "Key events" pill row */}
      {searchOpen && (
        <SearchModal
          year={viewYear}
          lang={prefs.lang}
          region={prefs.region}
          hijriMethod={prefs.hijriMethod}
          hijriOffset={prefs.hijriOffset}
          maghribRollover={prefs.maghribRollover}
          events={events}
          hapticsEnabled={prefs.hapticsEnabled}
          onJumpToDate={handleJumpToDate}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {/* S05 Event Editor Modal (Create & Edit) */}
      {editorOpen && (
        <QuickAddModal
          defaultDate={selectedDate}
          editingEvent={editingEvent}
          lang={prefs.lang}
          hapticsEnabled={prefs.hapticsEnabled}
          onSave={handleSaveEvent}
          onClose={() => {
            setEditorOpen(false);
            setEditingEvent(null);
          }}
        />
      )}

      {!isOnline && (
        <div className="t-toast" style={{ backgroundColor: '#B45309', color: '#FFFFFF' }}>
          Mode Offline — Data tersimpan lokal
        </div>
      )}

      {toastMsg && (
        <div className="t-toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
