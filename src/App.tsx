import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import { StaggeredMenuIcon } from './components/StaggeredMenuIcon';
import { SearchHeaderIcon } from './components/SearchHeaderIcon';
import { registerSW } from 'virtual:pwa-register';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  CalendarGrid,
  GRID_COLLAPSE_SHIFT,
  GRID_FULL_HEIGHT,
  GRID_ROW_PITCH,
  GRID_STRETCH_ROW_EXTRA,
  type DisplayLayers,
} from './components/CalendarGrid';
import { CalculatorsView } from './components/CalculatorsView';
import { DayDetailPanel } from './components/DayDetailPanel';
import { HolidaysView } from './components/HolidaysView';
import { IslamicNotesCard } from './components/IslamicNotesCard';
import { AppDrawer, type AppDrawerHandle } from './components/AppDrawer';
import { MonthAgenda } from './components/MonthAgenda';
import { CalendarViews, type CalendarViewKind } from './components/CalendarViews';
import { QuickAddModal } from './components/QuickAddModal';
import { EventDetailSheet } from './components/EventDetailSheet';
import { BottomQuickBar } from './components/BottomQuickBar';
import { smartParseEventText } from './lib/smartParse';
import { SearchModal } from './components/SearchModal';
import { SettingsView, type SplitRatio, type ThemeMode, type WeekStart } from './components/SettingsView';
import { WeatherCard } from './components/WeatherCard';
import { resolveGpsWeatherPlace, type WeatherPlace } from './lib/weather';
import {
  initSqliteStore,
  saveSqliteSnapshot,
  type StorageStatus,
} from './lib/sqliteStore';
import { TrashView, ManageCalendarsView } from './components/TrashManageViews';
import { DeviceSyncView } from './components/DeviceSyncView';
import { YearOverviewView } from './components/YearOverviewView';
import {
  formatDateKey,
  getHolidaysForDate,
  getHolidaysForYear,
  type HolidayRegion,
} from './data/holidays';
import {
  LANGUAGE_OPTIONS,
  MONTH_NAMES,
  UI_TEXT,
  WEEKDAY_FULL,
  getHolidayRegionForLang,
  isValidLangCode,
  type LangCode,
} from './data/i18n';
import {
  buildCssVariables,
  getActivePalette,
  getPaletteByCode,
  type GlobalThemeId,
} from './data/palettes';
import {
  nativeConsumePendingWidgetAction,
  nativeSetLauncherIconAutoMonthly,
  nativeSetLauncherIconPalette,
  nativeSetStatusBarStyle,
  nativeSetWidgetOpacity,
  nativeSyncWidgetData,
} from './lib/nativeBridge';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { getDaySummary, normalizeHijriMethod, type HijriMethod } from './lib/calendarMath';
import {
  getEventsForDate,
  isRecurringEvent,
  loadCalendars,
  loadEvents,
  mergeImportedEvents,
  occurrenceStartForDate,
  parseNaturalLanguageEvent,
  purgeExpiredTrash,
  saveCalendars,
  saveEventsDebounced,
  setCalendarRegistry,
  splitOccurrenceEdit,
  stampEventForSave,
  withOccurrenceException,
  type CalendarEvent,
  type EditScope,
  type EventCategory,
  type LocalCalendar,
} from './lib/events';
import { copyAttachmentBlob, deleteAttachmentBlob } from './lib/attachments';
import { triggerHaptic } from './lib/haptics';
import { stretchProgress, useCollapseSpring, useVerticalCollapseSwipe } from './lib/collapse';
import { addDaysLocal, toggleReminderDone } from './lib/views';
import { runAutoUpdate, type UpdateStatus } from './lib/updater';
import {
  checkDeviceSyncPermission,
  listDeviceCalendars,
  loadDeviceSyncSettings,
  requestDeviceSyncPermission,
  runDeviceSync,
  saveDeviceSyncSettings,
  type DeviceSyncSettings,
} from './lib/deviceSync';
import { syncDynamicFavicon } from './lib/icons';
import { APP_VERSION_NAME } from './lib/appVersion';
import { pendingWhatsNew, markWhatsNewSeen, type WhatsNewEntry } from './lib/whatsnew';
import {
  getNotifStatus,
  listenReminderActions,
  openExactAlarmSettings,
  requestNotifPermission,
  snoozeReminder,
  syncReminders,
  type NotifStatus,
} from './lib/notifications';

type ActiveTab =
  | 'calendar'
  | 'year'
  | CalendarViewKind
  | 'holidays'
  | 'tools'
  | 'trash'
  | 'sync'
  | 'manage'
  | 'settings';

const CARD_TABS: ActiveTab[] = ['calendar', 'week', 'day', 'schedule', 'reminders'];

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
  themeMode: ThemeMode;
  weekStart: WeekStart;
  showIslamicNotes: boolean;
  hapticsEnabled: boolean;
  dailySummaryEnabled: boolean;
  notifSound: boolean;
  notifVibrate: boolean;
  defaultReminderMinutes: number | null;
  splitRatio: SplitRatio;
  layers: DisplayLayers;
  visibleCategories: Record<string, boolean>;
  showHolidays: boolean;
  /** Cuaca Open-Meteo: opt-in, mati secara bawaan, tanpa jaringan sebelum dinyalakan. */
  weatherEnabled: boolean;
  weatherPlace: WeatherPlace | null;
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
  themeMode: 'system',
  weekStart: 'mon',
  showIslamicNotes: true,
  hapticsEnabled: true,
  dailySummaryEnabled: true,
  notifSound: true,
  notifVibrate: true,
  defaultReminderMinutes: 10,
  splitRatio: '70-30',
  layers: {
    showHijriPasaran: true,
    showFastingDots: true,
    showHolidayLabels: true,
    highlightFullDayEvents: false,
    showHijri: true,
    showPasaran: true,
  },
  visibleCategories: {
    personal: true,
    work: true,
    family: true,
    tradition: true,
    reminder: true,
  },
  showHolidays: true,
  weatherEnabled: false,
  weatherPlace: null,
};

function loadPrefs(): SavedPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const wp = parsed.weatherPlace;
    const weatherPlace: WeatherPlace | null =
      wp && typeof wp.name === 'string' && Number.isFinite(wp.latitude) && Number.isFinite(wp.longitude)
        ? wp
        : null;
    const themeMode: ThemeMode =
      parsed.themeMode === 'system' || parsed.themeMode === 'light' || parsed.themeMode === 'dark'
        ? parsed.themeMode
        : parsed.isDark === true
          ? 'dark'
          : 'light';
    const weekStart: WeekStart = parsed.weekStart === 'sun' ? 'sun' : 'mon';
    const safeLang: LangCode = isValidLangCode(parsed.lang) ? parsed.lang : DEFAULT_PREFS.lang;
    const autoRegion = getHolidayRegionForLang(safeLang);
    const mergedLayers = { ...DEFAULT_PREFS.layers, ...(parsed.layers ?? {}) };
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      lang: safeLang,
      region: autoRegion,
      themeMode,
      weekStart,
      showIslamicNotes: parsed.showIslamicNotes !== false,
      weatherPlace,
      hijriMethod: normalizeHijriMethod(parsed.hijriMethod),
      weatherEnabled: parsed.weatherEnabled !== false,
      layers: {
        ...mergedLayers,
        showHijri: mergedLayers.showHijri ?? mergedLayers.showHijriPasaran,
        showPasaran: mergedLayers.showPasaran ?? mergedLayers.showHijriPasaran,
      },
      visibleCategories: {
        ...DEFAULT_PREFS.visibleCategories,
        ...(parsed.visibleCategories ?? {}),
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Hapus isi berkas lampiran (IndexedDB) milik acara yang hilang permanen,
 * hanya bila tidak ada acara tersisa yang masih merujuk id yang sama.
 */
function cleanupAttachmentBlobs(before: CalendarEvent[], after: CalendarEvent[]): void {
  const stillReferenced = new Set(
    after.flatMap((ev) => (ev.attachments ?? []).map((att) => att.id).filter(Boolean))
  );
  const orphanIds = new Set<string>();
  for (const ev of before) {
    if (after.some((kept) => kept.id === ev.id)) continue;
    for (const att of ev.attachments ?? []) {
      if (att.id && !stillReferenced.has(att.id)) orphanIds.add(att.id);
    }
  }
  for (const id of orphanIds) {
    void deleteAttachmentBlob(id).catch(() => undefined);
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(today), [today]);

  const [prefs, setPrefs] = useState<SavedPrefs>(loadPrefs);
  const [allEvents, setAllEvents] = useState<CalendarEvent[]>(() =>
    purgeExpiredTrash(loadEvents())
  );
  const [calendarState, setCalendarState] = useState(loadCalendars);
  const calendars = calendarState.calendars;
  const defaultCalendarId = calendarState.defaultId;
  // Acara aktif vs Sampah: satu sumber data, deletedAt penandanya.
  const events = useMemo(() => allEvents.filter((ev) => !ev.deletedAt), [allEvents]);
  const trashEvents = useMemo(
    () =>
      allEvents
        .filter((ev) => ev.deletedAt)
        .sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? '')),
    [allEvents]
  );
  const setEvents = useCallback(
    (updater: (prev: CalendarEvent[]) => CalendarEvent[]) => {
      setAllEvents((prev) => {
        const active = prev.filter((ev) => !ev.deletedAt);
        const trash = prev.filter((ev) => ev.deletedAt);
        return [...updater(active), ...trash];
      });
    },
    []
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [whatsNew, setWhatsNew] = useState<WhatsNewEntry | null>(() => {
    try {
      const returning = window.localStorage.getItem(PREFS_KEY) !== null;
      return pendingWhatsNew(APP_VERSION_NAME, returning);
    } catch {
      return null;
    }
  });
  const drawerRef = useRef<AppDrawerHandle>(null);
  const navHistoryRef = useRef<ActiveTab[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  // Detail poin 4: lembar detail acara + cakupan ubah satu kejadian vs seri.
  const [detailEvent, setDetailEvent] = useState<{
    ev: CalendarEvent;
    occurrenceDateKey?: string;
  } | null>(null);
  const [scopeChoice, setScopeChoice] = useState<{
    ev: CalendarEvent;
    occurrenceDateKey: string;
  } | null>(null);
  const [editScope, setEditScope] = useState<EditScope>('series');
  const [editOccurrenceKey, setEditOccurrenceKey] = useState<string | undefined>(undefined);
  const [editorCategory, setEditorCategory] = useState<EventCategory | undefined>(undefined);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [collapse, setCollapse] = useState(0);
  const [collapseDragging, setCollapseDragging] = useState(false);
  const collapseRef = useRef(0);
  const selectedRowRef = useRef(0);
  const calendarSplitRef = useRef<HTMLDivElement>(null);

  const applyCollapseVisual = useCallback((value: number, dragging: boolean) => {
    collapseRef.current = value;
    const split = calendarSplitRef.current;
    if (!split) return;
    split.classList.toggle('is-collapse-dragging', dragging);
    const c = Math.max(0, Math.min(1, value));
    const st = stretchProgress(value);
    const selRow = selectedRowRef.current;

    // Pure overflow:hidden viewport height synchronized 1:1 with the 6 absolute week rows
    // (0px gap with agenda directly below -> mathematically impossible for rows 25-31 to bleed/overlap!)
    const vpH =
      value >= 0
        ? GRID_FULL_HEIGHT - c * GRID_COLLAPSE_SHIFT
        : GRID_FULL_HEIGHT + st * GRID_STRETCH_ROW_EXTRA * 6;
    split.style.setProperty('--t-vp-h', `${vpH.toFixed(2)}px`);

    for (let r = 0; r < 6; r++) {
      const y =
        value >= 0
          ? -selRow * GRID_ROW_PITCH * c
          : r * st * GRID_STRETCH_ROW_EXTRA;
      split.style.setProperty(`--t-row-y-${r}`, `${y.toFixed(2)}px`);
    }

    const otherOp = value >= 0 ? Math.max(0, 1 - c * 1.45) : 1;
    const pillOp = value < 0 ? Math.max(0, Math.min(1, (st - 0.1) / 0.55)) : 0;
    const pillY = value < 0 ? (1 - pillOp) * -5 : -5;
    const subOp = value < 0 ? Math.max(0, 1 - st * 1.9) : 1;

    split.style.setProperty('--t-other-row-op', otherOp.toFixed(3));
    split.style.setProperty('--t-pill-op', pillOp.toFixed(3));
    split.style.setProperty('--t-pill-y', `${pillY.toFixed(2)}px`);
    split.style.setProperty('--t-sub-op', subOp.toFixed(3));
    split.style.setProperty('--t-cell-h', `${(52 + st * GRID_STRETCH_ROW_EXTRA).toFixed(2)}px`);
  }, []);

  const handleCollapseSettle = useCallback((target: number) => {
    collapseRef.current = target;
    applyCollapseVisual(target, false);
    setCollapse(target);
    setCollapseDragging(false);
  }, [applyCollapseVisual]);

  const handleSelectedRowChange = useCallback((row: number) => {
    selectedRowRef.current = row;
    applyCollapseVisual(collapseRef.current, false);
  }, [applyCollapseVisual]);

  useEffect(() => {
    applyCollapseVisual(collapse, false);
  }, [collapse, applyCollapseVisual, activeTab]);

  const springCollapse = useCollapseSpring(collapseRef, applyCollapseVisual, handleCollapseSettle);
  const handleCollapseHaptic = useCallback(() => {
    triggerHaptic('tick', prefs.hapticsEnabled);
  }, [prefs.hapticsEnabled]);
  const agendaSwipe = useVerticalCollapseSwipe(
    collapseRef,
    applyCollapseVisual,
    springCollapse,
    handleCollapseHaptic
  );
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [notifStatus, setNotifStatus] = useState<NotifStatus | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const sqliteReadyRef = useRef(false);
  const dataDirtyRef = useRef(false);
  const dataSnapshotRef = useRef({ allEvents, calendars, defaultCalendarId });
  dataSnapshotRef.current = { allEvents, calendars, defaultCalendarId };
  const updateAttemptedRef = useRef(false);
  const [deviceSyncLastAt, setDeviceSyncLastAt] = useState<string | null>(
    () => loadDeviceSyncSettings().lastSyncAt
  );
  const [deviceSyncing, setDeviceSyncing] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const deviceSyncAttemptedRef = useRef(false);
  const allEventsRef = useRef(allEvents);
  allEventsRef.current = allEvents;

  const t = UI_TEXT[prefs.lang];
  const selectedDateKey = formatDateKey(selectedDate);

  useEffect(() => {
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignore in non-SW environments
    }
  }, []);

  const updateToastPhaseRef = useRef<string | null>(null);
  const handleUpdateStatus = useCallback((status: UpdateStatus) => {
    setUpdateStatus(status);
    if (status.phase !== updateToastPhaseRef.current) {
      if (status.phase === 'downloading') {
        updateToastPhaseRef.current = 'downloading';
        setToastMsg('Mengunduh di notifikasi');
      } else if (status.phase === 'permission-needed') {
        updateToastPhaseRef.current = 'permission-needed';
        setToastMsg('Izinkan instal dari sumber ini');
      } else if (status.phase === 'signature-mismatch') {
        updateToastPhaseRef.current = 'signature-mismatch';
        setToastMsg('Tanda tangan APK berbeda');
      } else if (status.phase === 'error' && status.latestVersion) {
        updateToastPhaseRef.current = 'error';
        setToastMsg('Unduhan update gagal');
      } else if (status.phase === 'up-to-date' || status.phase === 'installer-opened') {
        updateToastPhaseRef.current = status.phase;
      }
    }
  }, []);

  // Pembaruan otomatis: sekali per pembukaan aplikasi, tanpa tombol
  // download/install. Progres unduhan tampil di bilah notifikasi Android.
  useEffect(() => {
    if (updateAttemptedRef.current) return;
    updateAttemptedRef.current = true;
    const id = window.setTimeout(() => {
      void runAutoUpdate(handleUpdateStatus);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [handleUpdateStatus]);

  // Sinkron kalender perangkat otomatis (poin 2): hanya bila mode otomatis,
  // kalender sudah dipilih, dan izin sudah diberikan sebelumnya. Tidak
  // pernah meminta izin sendiri; gagal diam-diam, status jujur ada di
  // layar Sinkronkan.
  useEffect(() => {
    if (deviceSyncAttemptedRef.current) return;
    deviceSyncAttemptedRef.current = true;
    const settings = loadDeviceSyncSettings();
    if (settings.mode !== 'auto' || settings.selectedCalendarIds.length === 0) return;
    const id = window.setTimeout(() => {
      void (async () => {
        if ((await checkDeviceSyncPermission()) !== 'granted') return;
        try {
          const result = await runDeviceSync(
            allEventsRef.current,
            settings,
            loadCalendars().defaultId
          );
          setAllEvents(result.events);
          saveDeviceSyncSettings({
            ...settings,
            lastSyncAt: result.syncedAt,
            lastSummary: result.summary,
          });
          setDeviceSyncLastAt(result.syncedAt);
        } catch {
          // Diam: layar Sinkronkan menampilkan status sebenarnya.
        }
      })();
    }, 2500);
    return () => window.clearTimeout(id);
  }, []);

  // TGL-005 / TGL-074: 1-tap automatic sync across all device calendars from drawer.
  const handleQuickDeviceSync = useCallback(async () => {
    if (deviceSyncing) return;
    setDeviceSyncing(true);
    try {
      let perm = await checkDeviceSyncPermission();
      if (perm === 'prompt') {
        perm = await requestDeviceSyncPermission();
      }
      if (perm === 'unavailable') {
        setToastMsg('Sinkron perangkat hanya tersedia di aplikasi Android.');
        return;
      }
      if (perm !== 'granted') {
        setToastMsg('Izin kalender belum diberikan.');
        return;
      }
      const current = loadDeviceSyncSettings();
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
      saveDeviceSyncSettings(effectiveSettings);

      const result = await runDeviceSync(
        allEventsRef.current,
        effectiveSettings,
        loadCalendars().defaultId
      );
      setAllEvents(result.events);
      saveDeviceSyncSettings({
        ...effectiveSettings,
        lastSyncAt: result.syncedAt,
        lastSummary: result.summary,
      });
      setDeviceSyncLastAt(result.syncedAt);
      const totalChanges =
        result.stats.pulledNew +
        result.stats.pulledUpdated +
        result.stats.pushedNew +
        result.stats.pushedUpdated;
      triggerHaptic('confirm', prefs.hapticsEnabled);
      setToastMsg(
        totalChanges > 0
          ? `Sinkron selesai · ${totalChanges} acara diperbarui`
          : 'Sinkron selesai · Sudah cocok'
      );
    } catch (err) {
      setToastMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Sinkron gagal. Coba lagi nanti.'
      );
    } finally {
      setDeviceSyncing(false);
    }
  }, [deviceSyncing, prefs.hapticsEnabled]);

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
    saveEventsDebounced(allEvents);
  }, [allEvents]);

  // SQLite (native): inisialisasi + migrasi satu kali dari localStorage.
  // Data localStorage tampil duluan; hasil SQLite hanya menggantikan state
  // bila pengguna belum mengubah data selama inisialisasi berjalan.
  useEffect(() => {
    let cancelled = false;
    const initial = dataSnapshotRef.current;
    void initSqliteStore(
      {
        events: initial.allEvents,
        calendars: initial.calendars,
        defaultCalendarId: initial.defaultCalendarId,
      },
      APP_VERSION_NAME
    ).then((result) => {
      if (cancelled) return;
      setStorageStatus(result.status);
      if (result.status.mode === 'sqlite' && result.snapshot) {
        sqliteReadyRef.current = true;
        if (!dataDirtyRef.current) {
          setAllEvents(purgeExpiredTrash(result.snapshot.events));
          setCalendarState({
            calendars: result.snapshot.calendars,
            defaultId: result.snapshot.defaultCalendarId,
          });
        } else {
          // Pengguna sudah mengubah data: simpan versi pengguna, jangan timpa.
          const cur = dataSnapshotRef.current;
          void saveSqliteSnapshot({
            events: cur.allEvents,
            calendars: cur.calendars,
            defaultCalendarId: cur.defaultCalendarId,
          });
        }
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Setiap perubahan acara/kalender: cermin localStorage (efek di atas)
  // + SQLite terverifikasi bila sudah termigrasi. Kegagalan SQLite tidak
  // menghapus apa pun; statusnya tampil jujur di Pengaturan.
  const firstDataEffectRef = useRef(true);
  useEffect(() => {
    if (firstDataEffectRef.current) {
      firstDataEffectRef.current = false;
      return;
    }
    dataDirtyRef.current = true;
    if (!sqliteReadyRef.current) return;
    const id = window.setTimeout(() => {
      void saveSqliteSnapshot({ events: allEvents, calendars, defaultCalendarId }).then((res) => {
        setStorageStatus((prev) =>
          prev
            ? {
                ...prev,
                mode: res.ok ? 'sqlite' : prev.mode,
                eventCount: allEvents.length,
                calendarCount: calendars.length,
                lastSavedAt: res.savedAt ?? prev.lastSavedAt,
                message: res.ok
                  ? ''
                  : `Penyimpanan SQLite gagal (${res.message}); salinan cadangan lokal tetap aman.`,
              }
            : prev
        );
      });
    }, 350);
    return () => window.clearTimeout(id);
  }, [allEvents, calendars, defaultCalendarId]);

  // Registri kalender + simpan daftar kalender setiap berubah.
  useEffect(() => {
    setCalendarRegistry(calendars);
    saveCalendars(calendars, defaultCalendarId);
  }, [calendars, defaultCalendarId]);

  // Retensi Sampah 30 hari: bersihkan yang kedaluwarsa saat aplikasi dibuka,
  // sekalian isi berkas lampirannya yang tidak lagi dirujuk acara mana pun.
  useEffect(() => {
    setAllEvents((prev) => {
      const kept = purgeExpiredTrash(prev);
      cleanupAttachmentBlobs(prev, kept);
      return kept.length === prev.length ? prev : kept;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // TGL-046: Minta izin lokasi ramah sekali saat pertama kali dipakai untuk cuaca GPS otomatis.
  // Bila ditolak atau tidak tersedia, kartu cuaca disembunyikan diam-diam tanpa error.
  useEffect(() => {
    let active = true;
    const GPS_ASKED_KEY = 'tanggalan_gps_asked_v1';
    let alreadyAsked = false;
    try {
      alreadyAsked = window.localStorage.getItem(GPS_ASKED_KEY) === '1';
    } catch {
      alreadyAsked = false;
    }
    if (alreadyAsked && !prefs.weatherPlace) return;
    if (prefs.weatherPlace && !alreadyAsked) {
      try {
        window.localStorage.setItem(GPS_ASKED_KEY, '1');
      } catch {
        // ignore
      }
      return;
    }
    void resolveGpsWeatherPlace(prefs.lang).then((place) => {
      if (!active) return;
      try {
        window.localStorage.setItem(GPS_ASKED_KEY, '1');
      } catch {
        // ignore
      }
      if (place) {
        setPrefs((p) => ({ ...p, weatherEnabled: true, weatherPlace: place }));
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pasang ulang pengingat sistem setiap data/setelan berubah (debounce).
  // Edit/hapus acara membatalkan jadwal lama karena sinkronisasi memasang
  // ulang dari data terbaru; restart HP ditangani receiver plugin.
  useEffect(() => {
    const id = window.setTimeout(() => {
      void syncReminders(events, {
        sound: prefs.notifSound,
        vibrate: prefs.notifVibrate,
        morningSummary: prefs.dailySummaryEnabled,
      }).then(setNotifStatus);
    }, 600);
    return () => window.clearTimeout(id);
  }, [events, prefs.notifSound, prefs.notifVibrate, prefs.dailySummaryEnabled]);

  // Aksi Selesai / Tunda 10 mnt / Buka dari notifikasi sistem.
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    void listenReminderActions((action) => {
      if (!action.eventId || !action.dateKey) return;
      const ev = eventsRef.current.find((item) => item.id === action.eventId);
      if (!ev) return;
      if (action.actionId === 'done') {
        setEvents((prev) =>
          prev.map((item) =>
            item.id === ev.id && !item.completedDates?.includes(action.dateKey!)
              ? { ...item, completedDates: [...(item.completedDates ?? []), action.dateKey!] }
              : item
          )
        );
        showToast('Pengingat ditandai selesai');
      } else if (action.actionId === 'snooze') {
        void snoozeReminder(ev, action.dateKey, action.minutes ?? 0, {
          sound: prefsRef.current.notifSound,
          vibrate: prefsRef.current.notifVibrate,
          morningSummary: prefsRef.current.dailySummaryEnabled,
        });
        showToast('Pengingat ditunda 10 menit');
      } else {
        const [y, m, d] = action.dateKey.split('-').map(Number);
        handleJumpToDate(new Date(y, m - 1, d));
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const effectiveIsDark =
    prefs.themeMode === 'system' ? systemPrefersDark : prefs.themeMode === 'dark';

  const basePalette = useMemo(
    () => getActivePalette(prefs.globalTheme, viewMonth),
    [prefs.globalTheme, viewMonth]
  );

  // When a specific palette code (00..13) is explicitly chosen, global theme & icon unify on it
  const activePalette = useMemo(
    () => (prefs.selectedIconCode ? getPaletteByCode(prefs.selectedIconCode) : basePalette),
    [prefs.selectedIconCode, basePalette]
  );

  const iconPalette = activePalette;

  const upcomingWidgetInfo = useMemo(() => {
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const curYear = today.getFullYear();
    const curMonth = today.getMonth();
    const curMonthPrefix = `${curYear}-${String(curMonth + 1).padStart(2, '0')}-`;
    const allHolidays = [
      ...getHolidaysForYear(curYear, prefs.region),
      ...getHolidaysForYear(curYear + 1, prefs.region),
    ];
    const nationalHolidays = allHolidays
      .filter((h) => h.type === 'national' && h.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date));
    const nextHoliday = nationalHolidays[0] ?? null;
    const followingHoliday = nationalHolidays[1] ?? null;

    // Only surface Cuti Bersama when it exists in the current month (per Sesi #16 spec)
    const monthCutiList = allHolidays
      .filter((h) => h.type === 'cuti' && h.date.startsWith(curMonthPrefix))
      .sort((a, b) => a.date.localeCompare(b.date));
    const nextCuti =
      monthCutiList.find((h) => h.date >= todayKey) ?? monthCutiList[0] ?? null;

    const upcomingEvents = events
      .filter((ev) => ev.date >= todayKey && ev.category !== 'reminder')
      .sort((a, b) => a.date.localeCompare(b.date));
    const nextEvent = upcomingEvents[0] ?? null;

    let nextHolidayDays = 0;
    if (nextHoliday) {
      const [y, m, d] = nextHoliday.date.split('-').map(Number);
      const target = new Date(y, m - 1, d);
      nextHolidayDays = Math.max(
        0,
        Math.round((target.getTime() - startOfToday.getTime()) / 86_400_000)
      );
    }

    const monthHolidayDays = new Set<number>();
    const monthCutiDays = new Set<number>();
    for (const h of allHolidays) {
      if (!h.date.startsWith(curMonthPrefix)) continue;
      const dayNum = Number(h.date.slice(8, 10));
      if (!Number.isFinite(dayNum)) continue;
      if (h.type === 'cuti') monthCutiDays.add(dayNum);
      else monthHolidayDays.add(dayNum);
    }
    const monthEventDays = new Set<number>();
    for (const ev of events) {
      if (!ev.date.startsWith(curMonthPrefix) || ev.category === 'reminder') continue;
      const dayNum = Number(ev.date.slice(8, 10));
      if (Number.isFinite(dayNum)) monthEventDays.add(dayNum);
    }

    const todaySum = getDaySummary(
      today,
      prefs.hijriMethod,
      prefs.hijriOffset,
      prefs.maghribRollover
    );
    const islamicNoteText =
      todaySum.hijri.fastingTags[0] ??
      todaySum.hijri.events[0] ??
      `${todaySum.hijri.day} ${todaySum.hijri.monthName}`;

    return {
      nextHolidayTitle: nextHoliday?.name ?? '',
      nextHolidayDate: nextHoliday?.date ?? '',
      followingHolidayTitle: followingHoliday?.name ?? '',
      followingHolidayDate: followingHoliday?.date ?? '',
      nextHolidayDays,
      nextCutiTitle: nextCuti?.name ?? '',
      nextCutiDate: nextCuti?.date ?? '',
      nextEventTitle: nextEvent?.title ?? '',
      nextEventDate: nextEvent?.date ?? '',
      nextEventTime: nextEvent?.time ?? '',
      nextEventLocation: nextEvent?.location ?? '',
      islamicNoteText,
      hijriText: `${todaySum.hijri.day} ${todaySum.hijri.monthName} ${todaySum.hijri.year} H`,
      wetonText: todaySum.javanese.weton,
      monthHolidaysCsv: Array.from(monthHolidayDays).sort((a, b) => a - b).join(','),
      monthCutiCsv: Array.from(monthCutiDays).sort((a, b) => a - b).join(','),
      monthEventsCsv: Array.from(monthEventDays).sort((a, b) => a - b).join(','),
    };
  }, [today, todayKey, prefs.region, prefs.hijriMethod, prefs.hijriOffset, prefs.maghribRollover, events]);

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveIsDark) {
      root.classList.add('dark');
      root.setAttribute('data-mode', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-mode', 'light');
    }
    root.setAttribute('data-theme', activePalette.code);
    const vars = buildCssVariables(activePalette, effectiveIsDark);
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, v);
    }
    syncDynamicFavicon(iconPalette);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && vars['--t-surface']) meta.setAttribute('content', vars['--t-surface']);
    root.style.colorScheme = effectiveIsDark ? 'dark' : 'light';
    nativeSetStatusBarStyle(!effectiveIsDark);
  }, [activePalette, iconPalette, effectiveIsDark]);

  // TGL-054: Keep native main launcher icon (.DayIcon_{code}_{today}) synced with theme choice
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    if (prefs.globalTheme === 'nusantara' && prefs.selectedIconCode === null) {
      nativeSetLauncherIconAutoMonthly();
    } else {
      nativeSetLauncherIconPalette(activePalette.code);
    }
  }, [prefs.globalTheme, prefs.selectedIconCode, activePalette.code]);

  // Sync live data, palette colors & month markers to native home/lock screen widgets (TGL-066, TGL-067)
  useEffect(() => {
    nativeSyncWidgetData({
      themePrimary: activePalette.primary,
      iconPaletteCode: activePalette.code,
      surface: activePalette.surface,
      primary: activePalette.primary,
      primaryContainer: activePalette.primaryContainer,
      dot1: activePalette.dot1,
      dot2: activePalette.dot2,
      dot3: activePalette.dot3,
      nextHolidayTitle: upcomingWidgetInfo.nextHolidayTitle,
      nextHolidayDate: upcomingWidgetInfo.nextHolidayDate,
      followingHolidayTitle: upcomingWidgetInfo.followingHolidayTitle,
      followingHolidayDate: upcomingWidgetInfo.followingHolidayDate,
      region: prefs.region,
      nextCutiTitle: upcomingWidgetInfo.nextCutiTitle,
      nextCutiDate: upcomingWidgetInfo.nextCutiDate,
      nextEventTitle: upcomingWidgetInfo.nextEventTitle,
      nextEventDate: upcomingWidgetInfo.nextEventDate,
      nextEventTime: upcomingWidgetInfo.nextEventTime,
      nextEventLocation: upcomingWidgetInfo.nextEventLocation,
      islamicNoteText: upcomingWidgetInfo.islamicNoteText,
      hijriText: upcomingWidgetInfo.hijriText,
      wetonText: upcomingWidgetInfo.wetonText,
      hijriOffset: prefs.hijriOffset,
      monthHolidaysCsv: upcomingWidgetInfo.monthHolidaysCsv,
      monthCutiCsv: upcomingWidgetInfo.monthCutiCsv,
      monthEventsCsv: upcomingWidgetInfo.monthEventsCsv,
      weekStart: prefs.weekStart,
      isDark: effectiveIsDark,
    });
  }, [activePalette, effectiveIsDark, upcomingWidgetInfo, prefs.hijriOffset, prefs.weekStart, prefs.region]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 2400);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  const navigate = useCallback(
    (tab: ActiveTab) => {
      setActiveTab((prev) => {
        if (prev !== tab) navHistoryRef.current.push(prev);
        return tab;
      });
    },
    []
  );

  // Back satu tahap: editor/pencarian -> drawer -> agenda menyusut ->
  // tampilan sebelumnya -> Bulan -> baru keluar (Android).
  const backStateRef = useRef({ editorOpen, searchOpen, drawerOpen, collapse, activeTab });
  backStateRef.current = { editorOpen, searchOpen, drawerOpen, collapse, activeTab };
  const handleBack = useCallback((): boolean => {
    const st = backStateRef.current;
    if (st.editorOpen) { setEditorOpen(false); setEditingEvent(null); return true; }
    if (st.searchOpen) { setSearchOpen(false); return true; }
    if (st.drawerOpen) { setDrawerOpen(false); return true; }
    if (st.activeTab === 'calendar' && (st.collapse > 0.5 || st.collapse < -0.19)) { springCollapse(0); return true; }
    const prev = navHistoryRef.current.pop();
    if (prev && prev !== st.activeTab) { setActiveTab(prev); return true; }
    if (st.activeTab !== 'calendar') { setActiveTab('calendar'); return true; }
    return false;
  }, [springCollapse]);

  useEffect(() => {
    // Back satu tahap di Android lewat plugin resmi @capacitor/app.
    // Akar bug v0.0.6: paket @capacitor/app tidak terpasang, jadi
    // Capacitor.Plugins.App kosong dan listener backButton tidak pernah
    // terdaftar — tombol/gesture Back langsung keluar aplikasi.
    let handle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('backButton', () => {
        if (!handleBack()) void CapApp.exitApp();
      })
        .then((h) => { handle = h; })
        .catch(() => undefined);
    }
    // Web/PWA: satu entri history penjaga, Back browser mundur satu tahap.
    window.history.pushState({ tanggalanGuard: true }, '');
    const onPop = () => {
      if (handleBack()) window.history.pushState({ tanggalanGuard: true }, '');
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      void handle?.remove().catch(() => undefined);
    };
  }, [handleBack]);

  // TGL-063: Reliable 1-swipe AppDrawer open across all pages (pure touch-only on mobile):
  // - Calendar view: strict edge x <= 48px (excluding header buttons) or safe x <= 92px below header.
  // - Non-calendar views (year/week/day/schedule/reminders/holidays/tools/trash/manage): swipe right from anywhere!
  const swipeStateRef = useRef({ drawerOpen, editorOpen, searchOpen, activeTab });
  swipeStateRef.current = { drawerOpen, editorOpen, searchOpen, activeTab };
  useEffect(() => {
    let touchTrack: {
      id: number; startX: number; startY: number;
      lastX: number; lastT: number; vel: number; claimed: boolean; anywhere: boolean;
    } | null = null;
    let mouseTrack: {
      id: number; startX: number; startY: number;
      lastX: number; lastT: number; vel: number; claimed: boolean;
    } | null = null;

    const headerBottom = () =>
      56 + (window.visualViewport?.offsetTop ?? 0);

    const isIgnoredTarget = (el: EventTarget | null) => {
      if (!(el instanceof Element)) return false;
      if (el.closest('input[type="range"], input, textarea, select')) return true;
      return false;
    };

    const getStartZone = (x: number, y: number, target: EventTarget | null) => {
      const st = swipeStateRef.current;
      if (st.drawerOpen || st.editorOpen || st.searchOpen) return null;
      if (st.activeTab === 'settings') return null;
      if (isIgnoredTarget(target)) return null;
      // Don't hijack taps on header buttons themselves
      if (target instanceof Element && target.closest('.t-topbar button')) return null;

      if (st.activeTab !== 'calendar') {
        return { allowed: true, anywhere: true };
      }
      const inStrictEdge = x <= 48;
      const inSafeEdge = x <= 92 && y >= headerBottom();
      if (inStrictEdge || inSafeEdge) {
        return { allowed: true, anywhere: false };
      }
      return null;
    };

    const finishOpenSwipe = (dx: number, vel: number, isCancel: boolean) => {
      const width = Math.min(window.innerWidth * 0.86, 340);
      const shouldOpen = isCancel
        ? dx > 28 || vel > 0.2 || dx / width > 0.38
        : dx > 38 || vel > 0.24 || dx / width > 0.34;
      drawerRef.current?.snapTo(shouldOpen);
      setDrawerOpen(shouldOpen);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const zone = getStartZone(t.clientX, t.clientY, e.target);
      if (!zone) return;
      touchTrack = {
        id: t.identifier, startX: t.clientX, startY: t.clientY,
        lastX: t.clientX, lastT: performance.now(), vel: 0, claimed: false, anywhere: zone.anywhere,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchTrack) return;
      let t: Touch | null = null;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === touchTrack.id) {
          t = e.touches[i];
          break;
        }
      }
      if (!t) return;
      const dx = t.clientX - touchTrack.startX;
      const dy = t.clientY - touchTrack.startY;
      if (!touchTrack.claimed) {
        if (Math.abs(dy) > (touchTrack.anywhere ? 16 : 22) && Math.abs(dy) > Math.abs(dx) * 1.15) {
          touchTrack = null;
          return;
        }
        const claimDx = touchTrack.anywhere ? 14 : 10;
        const ratio = touchTrack.anywhere ? 1.2 : 1.1;
        if (dx < claimDx || dx <= Math.abs(dy) * ratio) return;
        touchTrack.claimed = true;
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      if (now > touchTrack.lastT) {
        touchTrack.vel = (t.clientX - touchTrack.lastX) / (now - touchTrack.lastT);
      }
      touchTrack.lastX = t.clientX;
      touchTrack.lastT = now;
      const width = Math.min(window.innerWidth * 0.86, 340);
      drawerRef.current?.setDragProgress(Math.max(0, Math.min(1, dx / width)));
    };

    const settleTouch = (isCancel: boolean) => {
      if (!touchTrack) return;
      const tr = touchTrack;
      touchTrack = null;
      if (!tr.claimed) return;
      finishOpenSwipe(tr.lastX - tr.startX, tr.vel, isCancel);
    };

    const onTouchEnd = () => settleTouch(false);
    const onTouchCancel = () => settleTouch(true);

    // Desktop mouse fallback only
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const zone = getStartZone(e.clientX, e.clientY, e.target);
      if (!zone || zone.anywhere) return;
      mouseTrack = {
        id: 1, startX: e.clientX, startY: e.clientY,
        lastX: e.clientX, lastT: performance.now(), vel: 0, claimed: false,
      };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!mouseTrack) return;
      const dx = e.clientX - mouseTrack.startX;
      const dy = e.clientY - mouseTrack.startY;
      if (!mouseTrack.claimed) {
        if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx) * 1.2) {
          mouseTrack = null;
          return;
        }
        if (dx < 8 || dx <= Math.abs(dy) * 1.15) return;
        mouseTrack.claimed = true;
      }
      const now = performance.now();
      if (now > mouseTrack.lastT) {
        mouseTrack.vel = (e.clientX - mouseTrack.lastX) / (now - mouseTrack.lastT);
      }
      mouseTrack.lastX = e.clientX;
      mouseTrack.lastT = now;
      const width = Math.min(window.innerWidth * 0.86, 340);
      drawerRef.current?.setDragProgress(Math.max(0, Math.min(1, dx / width)));
    };
    const onMouseUp = (e: MouseEvent) => {
      if (!mouseTrack) return;
      const tr = mouseTrack;
      mouseTrack = null;
      if (!tr.claimed) return;
      finishOpenSwipe(e.clientX - tr.startX, tr.vel, false);
    };

    window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    window.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
    window.addEventListener('touchend', onTouchEnd, { capture: true, passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { capture: true, passive: true });
    window.addEventListener('mousedown', onMouseDown, { capture: true, passive: true });
    window.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
    window.addEventListener('mouseup', onMouseUp, { capture: true, passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
      window.removeEventListener('touchcancel', onTouchCancel, { capture: true });
      window.removeEventListener('mousedown', onMouseDown, { capture: true });
      window.removeEventListener('mousemove', onMouseMove, { capture: true });
      window.removeEventListener('mouseup', onMouseUp, { capture: true });
    };
  }, []);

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
    setActiveTab((tab) => (CARD_TABS.includes(tab) ? tab : 'calendar'));
  }, [prefs.hapticsEnabled]);

  const handleJumpToDate = useCallback(
    (date: Date) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      setViewYear(date.getFullYear());
      setViewMonth(date.getMonth());
      setSelectedDate(date);
      navigate('calendar');
    },
    [prefs.hapticsEnabled, navigate]
  );

  const handleSelectDate = useCallback(
    (date: Date) => {
      setSelectedDate(date);
      if (date.getMonth() !== viewMonth || date.getFullYear() !== viewYear) {
        setViewYear(date.getFullYear());
        setViewMonth(date.getMonth());
      }
    },
    [viewMonth, viewYear]
  );

  const handleOpenCreate = useCallback(
    (category?: EventCategory) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      setEditingEvent(null);
      setEditScope('series');
      setEditOccurrenceKey(undefined);
      setEditorCategory(category ?? defaultCalendarId);
      setEditorOpen(true);
    },
    [prefs.hapticsEnabled, defaultCalendarId]
  );

  const handleToggleReminder = useCallback((ev: CalendarEvent, dateKey: string) => {
    setEvents((prev) =>
      prev.map((item) => (item.id === ev.id ? toggleReminderDone(item, dateKey) : item))
    );
  }, []);

  // TGL-066: Handle deep-link actions tapped from native Android widgets (+ editor, date, today)
  useEffect(() => {
    const applyWidgetAction = (action?: string, dateStr?: string) => {
      if (!action) return;
      if (action === 'open_editor') {
        handleOpenCreate();
        return;
      }
      if (action === 'open_date' && dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [y, m, d] = dateStr.split('-').map(Number);
        if (y && m && d) {
          handleJumpToDate(new Date(y, m - 1, d));
          return;
        }
      }
      if (action === 'open_today') {
        handleJumpToday();
      }
    };

    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ action?: string; date?: string }>).detail;
      applyWidgetAction(detail?.action, detail?.date);
    };
    window.addEventListener('tanggalan:widget-action', onEvent);
    if (Capacitor.isNativePlatform()) {
      void nativeConsumePendingWidgetAction().then((pending) => {
        if (pending?.action) applyWidgetAction(pending.action, pending.date);
      });
    }
    return () => window.removeEventListener('tanggalan:widget-action', onEvent);
  }, [handleOpenCreate, handleJumpToDate, handleJumpToday]);

  // Ketuk kartu acara = buka detail dulu (poin 4), bukan langsung editor.
  const handleOpenDetail = useCallback((ev: CalendarEvent, occurrenceDateKey?: string) => {
    setDetailEvent({
      ev,
      occurrenceDateKey: occurrenceDateKey
        ? occurrenceStartForDate(ev, occurrenceDateKey) ?? undefined
        : undefined,
    });
  }, []);

  // Ubah acara berulang selalu ditanya cakupannya: kejadian ini saja
  // (EXDATE + acara lepas) atau seluruh seri. Acara biasa langsung editor.
  const handleOpenEdit = useCallback((ev: CalendarEvent, occurrenceDateKey?: string) => {
    const occurrence = occurrenceDateKey
      ? occurrenceStartForDate(ev, occurrenceDateKey) ?? undefined
      : undefined;
    setDetailEvent(null);
    if (isRecurringEvent(ev) && occurrence) {
      setScopeChoice({ ev, occurrenceDateKey: occurrence });
      return;
    }
    setEditScope('series');
    setEditOccurrenceKey(undefined);
    setEditingEvent(ev);
    setEditorOpen(true);
  }, []);

  const chooseEditScope = useCallback((scope: EditScope) => {
    setScopeChoice((choice) => {
      if (choice) {
        setEditScope(scope);
        setEditOccurrenceKey(scope === 'occurrence' ? choice.occurrenceDateKey : undefined);
        setEditingEvent(choice.ev);
        setEditorOpen(true);
      }
      return null;
    });
  }, []);

  const handleSaveEvent = useCallback(
    (ev: CalendarEvent, isEdit: boolean) => {
      const stamped = stampEventForSave(ev);
      if (isEdit && editScope === 'occurrence' && editOccurrenceKey && editingEvent) {
        // Satu kejadian dipisah: seri hanya ditambah EXDATE, hasil edit
        // jadi acara lepas ber-id baru; isi lampiran warisan disalin.
        const newId = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const { series, detached, attachmentCopies } = splitOccurrenceEdit(
          editingEvent,
          stamped,
          editOccurrenceKey,
          newId
        );
        for (const copy of attachmentCopies) {
          void copyAttachmentBlob(copy.from, copy.to).catch(() => undefined);
        }
        setEvents((prev) => [
          ...prev.map((item) => (item.id === series.id ? series : item)),
          detached,
        ]);
        showToast('Kejadian ini diubah');
        return;
      }
      setEvents((prev) =>
        isEdit ? prev.map((item) => (item.id === stamped.id ? stamped : item)) : [...prev, stamped]
      );
      showToast(isEdit ? t.updatedToast : t.savedToast);
    },
    [showToast, t.savedToast, t.updatedToast, editScope, editOccurrenceKey, editingEvent]
  );

  // Tambah cepat dari pill menu bawah: teks alami diurai jadi acara
  // nyata pada tanggal terpilih (jam/kategori/ulangan dari teks),
  // pengingat bawaan ikut terpasang dan terjadwal.
  const handleQuickAdd = useCallback(
    (text: string) => {
      const parsed = parseNaturalLanguageEvent(text, selectedDate);
      const smart = smartParseEventText(text, selectedDate);
      const category =
        activeTab === 'reminders' ? 'reminder' : parsed.category === 'personal' ? defaultCalendarId : parsed.category;
      const reminders =
        prefs.defaultReminderMinutes != null ? [prefs.defaultReminderMinutes] : [10];
      handleSaveEvent(
        {
          id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: smart?.hasSignal ? smart.title : parsed.title,
          date: smart?.date ?? parsed.date,
          time: smart?.time ?? parsed.time,
          endTime: smart?.endTime,
          location: smart?.location,
          category,
          repeat: parsed.repeat,
          reminderMinutes: reminders[0],
          remindersMinutes: reminders,
        },
        false
      );
    },
    [selectedDate, activeTab, defaultCalendarId, prefs.defaultReminderMinutes, handleSaveEvent]
  );

  // Hapus acara = masuk Sampah (30 hari), bukan hilang. Pengingatnya
  // otomatis batal karena sinkronisasi hanya memasang acara aktif.
  const handleDeleteEvent = useCallback(
    (id: string, occurrenceDateKey?: string) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      if (occurrenceDateKey) {
        // Hapus satu kejadian = EXDATE pada seri, bukan Sampah.
        setAllEvents((prev) =>
          prev.map((ev) =>
            ev.id === id ? withOccurrenceException(ev, occurrenceDateKey) : ev
          )
        );
        showToast('Kejadian ini dihapus');
        return;
      }
      const now = new Date().toISOString();
      setAllEvents((prev) =>
        prev.map((ev) => (ev.id === id ? { ...ev, deletedAt: now } : ev))
      );
      showToast('Dipindah ke Sampah');
    },
    [prefs.hapticsEnabled, showToast]
  );

  // Hapus lampiran dari detail: metadata lepas dari acara, isi berkas di
  // IndexedDB ikut dihapus bila tidak dirujuk acara lain.
  const handleRemoveAttachment = useCallback(
    (eventId: string, attachmentId: string | undefined) => {
      setAllEvents((prev) => {
        const next = prev.map((ev) =>
          ev.id === eventId
            ? {
                ...ev,
                attachments: (ev.attachments ?? []).filter((att) => att.id !== attachmentId),
                updatedAt: new Date().toISOString(),
              }
            : ev
        );
        if (
          attachmentId &&
          !next.some((ev) => (ev.attachments ?? []).some((att) => att.id === attachmentId))
        ) {
          void deleteAttachmentBlob(attachmentId).catch(() => undefined);
        }
        return next;
      });
      setDetailEvent((detail) =>
        detail && detail.ev.id === eventId
          ? {
              ...detail,
              ev: {
                ...detail.ev,
                attachments: (detail.ev.attachments ?? []).filter(
                  (att) => att.id !== attachmentId
                ),
              },
            }
          : detail
      );
      showToast('Lampiran dihapus');
    },
    [showToast]
  );

  const handleRestoreTrash = useCallback(
    (ids: string[]) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      setAllEvents((prev) =>
        prev.map((ev) =>
          ids.includes(ev.id) ? { ...ev, deletedAt: undefined } : ev
        )
      );
      showToast(ids.length > 1 ? `${ids.length} acara dipulihkan` : 'Acara dipulihkan');
    },
    [prefs.hapticsEnabled, showToast]
  );

  const handleDeleteForever = useCallback(
    (ids: string[]) => {
      triggerHaptic('tick', prefs.hapticsEnabled);
      setAllEvents((prev) => {
        const next = prev.filter((ev) => !ids.includes(ev.id));
        cleanupAttachmentBlobs(prev, next);
        return next;
      });
      showToast('Dihapus permanen');
    },
    [prefs.hapticsEnabled, showToast]
  );

  const handleEmptyTrash = useCallback(() => {
    triggerHaptic('tick', prefs.hapticsEnabled);
    setAllEvents((prev) => {
      const next = prev.filter((ev) => !ev.deletedAt);
      cleanupAttachmentBlobs(prev, next);
      return next;
    });
    showToast('Sampah dikosongkan');
  }, [prefs.hapticsEnabled, showToast]);

  const handleUpdateCalendar = useCallback(
    (id: string, label: string, color: string) => {
      setCalendarState((prev) => ({
        ...prev,
        calendars: prev.calendars.map((cal) =>
          cal.id === id ? { ...cal, label, color } : cal
        ),
      }));
      showToast('Kalender diperbarui');
    },
    [showToast]
  );

  const handleCreateCalendar = useCallback(
    (label: string, color: string) => {
      const id = `cal-${Date.now().toString(36)}`;
      setCalendarState((prev) => ({
        ...prev,
        calendars: [...prev.calendars, { id, label, color }],
      }));
      setPrefs((p) => ({
        ...p,
        visibleCategories: { ...p.visibleCategories, [id]: true },
      }));
      showToast(`Kalender ${label} dibuat`);
    },
    [showToast]
  );

  const handleDeleteCalendar = useCallback(
    (id: string, mode: 'move' | 'trash') => {
      const now = new Date().toISOString();
      setAllEvents((prev) =>
        prev.map((ev) => {
          if (ev.category !== id) return ev;
          return mode === 'move'
            ? { ...ev, category: 'personal' }
            : { ...ev, category: 'personal', deletedAt: ev.deletedAt ?? now };
        })
      );
      setCalendarState((prev) => ({
        calendars: prev.calendars.filter((cal) => cal.id !== id),
        defaultId: prev.defaultId === id ? 'personal' : prev.defaultId,
      }));
      showToast(
        mode === 'move'
          ? 'Kalender dihapus'
          : 'Kalender masuk Sampah'
      );
    },
    [showToast]
  );

  const handleSetDefaultCalendar = useCallback(
    (id: string) => {
      setCalendarState((prev) => ({ ...prev, defaultId: id }));
      showToast('Kalender bawaan diperbarui');
    },
    [showToast]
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
        setDrawerOpen(false);
        setSearchOpen(false);
        return;
      }
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (k === 'arrowleft' || k === 'arrowright') {
        const dir = k === 'arrowleft' ? -1 : 1;
        if (activeTab === 'week') handleSelectDate(addDaysLocal(selectedDate, dir * 7));
        else if (activeTab === 'day') handleSelectDate(addDaysLocal(selectedDate, dir));
        else handleChangeMonth(dir);
      }
      else if (k === 't') handleJumpToday();
      else if (k === 'n') {
        e.preventDefault();
        handleOpenCreate();
      } else if (k === 'y') navigate('year');
      else if (k === 'h') navigate('holidays');
      else if (k === 'c') navigate('tools');
      else if (k === 's') navigate('settings');
      else if (k === 'd')
        setPrefs((p) => {
          const nextDark = !(p.themeMode === 'system' ? systemPrefersDark : p.themeMode === 'dark');
          return { ...p, isDark: nextDark, themeMode: nextDark ? 'dark' : 'light' };
        });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChangeMonth, handleJumpToday, handleOpenCreate, handleSelectDate, activeTab, selectedDate]);

  const selectedSummary = useMemo(
    () => getDaySummary(selectedDate, prefs.hijriMethod, prefs.hijriOffset, prefs.maghribRollover),
    [selectedDate, prefs.hijriMethod, prefs.hijriOffset, prefs.maghribRollover]
  );

  const selectedEvents = useMemo(
    () => getEventsForDate(events, selectedDateKey),
    [events, selectedDateKey]
  );

  const visibleEvents = useMemo(
    () => events.filter((ev) => prefs.visibleCategories[ev.category] !== false),
    [events, prefs.visibleCategories]
  );

  const selectedVisibleEvents = useMemo(
    () => getEventsForDate(visibleEvents, selectedDateKey),
    [visibleEvents, selectedDateKey]
  );

  const selectedHolidays = useMemo(
    () => (prefs.showHolidays ? getHolidaysForDate(selectedDateKey, prefs.region) : []),
    [prefs.showHolidays, selectedDateKey, prefs.region]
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

  const tabTitle =
    activeTab === 'schedule'
      ? 'Jadwal'
      : activeTab === 'reminders'
        ? 'Pengingat'
        : activeTab === 'calendar' || activeTab === 'week' || activeTab === 'day'
          ? monthName
      : activeTab === 'year'
        ? String(viewYear)
        : activeTab === 'holidays'
          ? t.navHolidays
          : activeTab === 'tools'
            ? t.navTools
            : activeTab === 'trash'
              ? 'Sampah'
              : activeTab === 'sync'
                ? 'Sinkronkan'
              : activeTab === 'manage'
                ? 'Kelola kalender'
                : t.navSettings;

  return (
    <div className={`t-app-shell${CARD_TABS.includes(activeTab) ? ' is-card-theme' : ''}`}>
      {activeTab !== 'trash' && activeTab !== 'manage' && activeTab !== 'sync' && activeTab !== 'settings' && (
        <div className="t-header-fade" aria-hidden="true" />
      )}
      {activeTab !== 'trash' && activeTab !== 'manage' && activeTab !== 'sync' && activeTab !== 'settings' && (
      <header className="t-topbar">
        <div className="t-topbar-side">
          <button
            type="button"
            className="t-topbar-icon"
            aria-label="Buka menu"
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (!t) return;
              e.currentTarget.dataset.tx = String(t.clientX);
              e.currentTarget.dataset.ty = String(t.clientY);
            }}
            onTouchEnd={(e) => {
              const t = e.changedTouches[0];
              const sx = Number(e.currentTarget.dataset.tx ?? NaN);
              const sy = Number(e.currentTarget.dataset.ty ?? NaN);
              if (t && Number.isFinite(sx) && Math.hypot(t.clientX - sx, t.clientY - sy) > 12) {
                return;
              }
              e.preventDefault();
              triggerHaptic('tick', prefs.hapticsEnabled);
              drawerRef.current?.snapTo(true);
              setDrawerOpen(true);
            }}
            onClick={() => {
              triggerHaptic('tick', prefs.hapticsEnabled);
              drawerRef.current?.snapTo(true);
              setDrawerOpen(true);
            }}
          >
            <StaggeredMenuIcon size={22} />
          </button>
        </div>
        {activeTab === 'year' ? (
          <button
            type="button"
            className="t-topbar-title is-interactive tabular-nums"
            aria-label={`Pilih tahun (saat ini ${viewYear})`}
            aria-haspopup="dialog"
            aria-expanded={yearPickerOpen}
            onClick={() => {
              triggerHaptic('tick', prefs.hapticsEnabled);
              setYearPickerOpen(true);
            }}
          >
            {tabTitle}
          </button>
        ) : (
          <h1 className="t-topbar-title">{tabTitle}</h1>
        )}
        <div className="t-topbar-side is-right">
          <button
            type="button"
            className="t-topbar-icon"
            aria-label={t.searchTitle}
            onClick={() => {
              triggerHaptic('tick', prefs.hapticsEnabled);
              setSearchOpen(true);
            }}
          >
            <SearchHeaderIcon size={19} />
          </button>
          <button
            type="button"
            className="t-today-btn"
            aria-label={t.today}
            onClick={handleJumpToday}
          >
            {today.getDate()}
          </button>
        </div>
      </header>
      )}

      <main className={`t-main-container${activeTab === 'settings' ? ' is-settings-route' : ''}`}>
        {activeTab === 'calendar' && (
          <div className={`t-split-grid ratio-${prefs.splitRatio}`}>
            <div ref={calendarSplitRef} className="min-w-0 flex flex-col">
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
                weekStart={prefs.weekStart}
                events={visibleEvents}
                showHolidays={prefs.showHolidays}
                layers={prefs.layers}
                hapticsEnabled={prefs.hapticsEnabled}
                collapse={collapse}
                collapseRef={collapseRef}
                collapseDragging={collapseDragging}
                onCollapseChange={applyCollapseVisual}
                onSpringCollapse={springCollapse}
                onSelectedRowChange={handleSelectedRowChange}
                onSelectDate={handleSelectDate}
                onChangeMonth={handleChangeMonth}
                onRescheduleEvent={handleRescheduleEvent}
              />

              <div
                ref={agendaSwipe.zoneRef}
                className="t-agenda-zone is-gpu-agenda"
                {...agendaSwipe.handlers}
              >
                <MonthAgenda
                  selectedDate={selectedDate}
                  summary={selectedSummary}
                  events={selectedVisibleEvents}
                  holidays={selectedHolidays}
                  lang={prefs.lang}
                  isToday={selectedDateKey === todayKey}
                  collapse={collapse}
                  onOpenEvent={handleOpenDetail}
                />

                {/* Month Holidays & Cuti Bersama Strip (external title, semantic red card) */}
              {prefs.showHolidays && currentMonthHolidays.length > 0 && (
                <section className="t-ext-section" aria-label={`Libur & Cuti Bersama (${prefs.region})`}>
                  <div className="t-ext-section-head">
                    <h2 className="t-ext-section-title">
                      Libur &amp; Cuti Bersama ({prefs.region})
                    </h2>
                  </div>
                  <div className="t-holiday-section-card">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {currentMonthHolidays.map((h) => {
                        const dNum = Number(h.date.split('-')[2]);
                        return (
                          <button
                            key={`${h.date}-${h.name}`}
                            type="button"
                            className="t-holiday-item"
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
                              <div className="text-[11px] opacity-85">
                                {h.type === 'national' ? t.holidays : t.cutiBersama}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {/* "Catatan Penting Hari Islam" Card on S01 */}
              {prefs.showIslamicNotes && (
                <IslamicNotesCard
                  year={viewYear}
                  month={viewMonth}
                  lang={prefs.lang}
                  hijriMethod={prefs.hijriMethod}
                  hijriOffset={prefs.hijriOffset}
                  maghribRollover={prefs.maghribRollover}
                  onSelectDate={handleSelectDate}
                />
              )}

              {prefs.weatherEnabled && prefs.weatherPlace && (
                <WeatherCard
                  place={prefs.weatherPlace}
                  lang={prefs.lang}
                  isOnline={isOnline}
                  selectedDateKey={selectedDateKey}
                />
              )}
              </div>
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
                onAddEvent={() => handleOpenCreate()}
                onEditEvent={handleOpenEdit}
                onDeleteEvent={handleDeleteEvent}
                onRemoveAttachment={handleRemoveAttachment}
                onToast={showToast}
              />
            </aside>
          </div>
        )}

        {(activeTab === 'week' ||
          activeTab === 'day' ||
          activeTab === 'schedule' ||
          activeTab === 'reminders') && (
          <CalendarViews
            kind={activeTab}
            selectedDate={selectedDate}
            todayKey={todayKey}
            events={visibleEvents}
            lang={prefs.lang}
            region={prefs.region}
            showHolidays={prefs.showHolidays}
            hijriMethod={prefs.hijriMethod}
            hijriOffset={prefs.hijriOffset}
            maghribRollover={prefs.maghribRollover}
            hapticsEnabled={prefs.hapticsEnabled}
            onSelectDate={handleSelectDate}
            onOpenEvent={handleOpenDetail}
            onToggleReminder={handleToggleReminder}
            onAddReminder={() => handleOpenCreate('reminder')}
          />
        )}

        {activeTab === 'year' && (
          <YearOverviewView
            year={viewYear}
            todayKey={todayKey}
            lang={prefs.lang}
            region={prefs.region}
            globalTheme={prefs.globalTheme}
            pickerOpen={yearPickerOpen}
            onClosePicker={() => setYearPickerOpen(false)}
            onChangeRegion={(region) => {
              triggerHaptic('tick', prefs.hapticsEnabled);
              setPrefs((p) => ({ ...p, region }));
              showToast(`Wilayah libur: ${region}`);
            }}
            onChangeYear={setViewYear}
            onSelectMonth={(mIdx) => {
              setViewMonth(mIdx);
              navigate('calendar');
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
          <div className="t-tools">
          <CalculatorsView
            lang={prefs.lang}
            region={prefs.region}
            hijriMethod={prefs.hijriMethod}
            onJumpToDate={handleJumpToDate}
          />
          </div>
        )}

        {activeTab === 'trash' && (
          <TrashView
            trash={trashEvents}
            hapticsEnabled={prefs.hapticsEnabled}
            onOpenDrawer={() => setDrawerOpen(true)}
            onRestore={handleRestoreTrash}
            onDeleteForever={handleDeleteForever}
            onEmptyTrash={handleEmptyTrash}
          />
        )}

        {activeTab === 'sync' && (
          <DeviceSyncView
            allEvents={allEvents}
            defaultCalendarId={defaultCalendarId}
            hapticsEnabled={prefs.hapticsEnabled}
            onOpenDrawer={() => setDrawerOpen(true)}
            onApplyAllEvents={setAllEvents}
            onImportEvents={(incoming) =>
              setAllEvents((prev) => mergeImportedEvents(prev, incoming))
            }
            onSynced={setDeviceSyncLastAt}
            onToast={showToast}
          />
        )}

        {activeTab === 'manage' && (
          <ManageCalendarsView
            calendars={calendars}
            defaultCalendarId={defaultCalendarId}
            visibleCategories={prefs.visibleCategories}
            eventCounts={Object.fromEntries(
              calendars.map((cal) => [
                cal.id,
                events.filter((ev) => ev.category === cal.id).length,
              ])
            )}
            hapticsEnabled={prefs.hapticsEnabled}
            onOpenDrawer={() => setDrawerOpen(true)}
            onToggleVisible={(id) =>
              setPrefs((p) => ({
                ...p,
                visibleCategories: {
                  ...p.visibleCategories,
                  [id]: p.visibleCategories[id] === false,
                },
              }))
            }
            onUpdateCalendar={handleUpdateCalendar}
            onCreateCalendar={handleCreateCalendar}
            onDeleteCalendar={handleDeleteCalendar}
            onSetDefault={handleSetDefaultCalendar}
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
            showHolidays={prefs.showHolidays}
            showIslamicNotes={prefs.showIslamicNotes}
            weekStart={prefs.weekStart}
            themeMode={prefs.themeMode}
            splitRatio={prefs.splitRatio}
            isDark={effectiveIsDark}
            hapticsEnabled={prefs.hapticsEnabled}
            dailySummaryEnabled={prefs.dailySummaryEnabled}
            events={events}
            trashCount={trashEvents.length}
            updateStatus={updateStatus}
            notifStatus={notifStatus}
            notifSound={prefs.notifSound}
            notifVibrate={prefs.notifVibrate}
            defaultReminderMinutes={prefs.defaultReminderMinutes}
            nextHolidayTitle={upcomingWidgetInfo.nextHolidayTitle}
            nextHolidayDays={upcomingWidgetInfo.nextHolidayDays}
            onBack={() => handleBack()}
            onToggleNotifSound={() => setPrefs((p) => ({ ...p, notifSound: !p.notifSound }))}
            onToggleNotifVibrate={() => setPrefs((p) => ({ ...p, notifVibrate: !p.notifVibrate }))}
            onChangeDefaultReminder={(defaultReminderMinutes) =>
              setPrefs((p) => ({ ...p, defaultReminderMinutes }))
            }
            onRequestNotifPermission={() => {
              void requestNotifPermission().then((status) => {
                setNotifStatus(status);
                if (status.permission === 'granted') {
                  void syncReminders(events, {
                    sound: prefs.notifSound,
                    vibrate: prefs.notifVibrate,
                    morningSummary: prefs.dailySummaryEnabled,
                  }).then(setNotifStatus);
                }
              });
            }}
            onOpenExactAlarmSettings={() => {
              void openExactAlarmSettings().then(() =>
                window.setTimeout(() => void getNotifStatus().then(setNotifStatus), 800)
              );
            }}
            onChangeLang={(lang) => {
              const autoRegion = getHolidayRegionForLang(lang);
              const opt = LANGUAGE_OPTIONS.find((o) => o.code === lang);
              setPrefs((p) => ({ ...p, lang, region: autoRegion }));
              showToast(`${opt?.label ?? lang.toUpperCase()} · ${UI_TEXT[lang].langActive}`);
            }}
            onSelectPalette={(code) => {
              const pInfo = getPaletteByCode(code);
              setPrefs((p) => ({ ...p, selectedIconCode: pInfo.code }));
              // TGL-054: Main launcher icon switches to .DayIcon_{code}_{today} (auto_monthly = false)
              nativeSetLauncherIconPalette(pInfo.code);
              showToast('Tema & ikon diperbarui');
            }}
            onToggleNusantaraAuto={() => {
              setPrefs((p) => {
                const currentlyAuto = p.globalTheme === 'nusantara' && p.selectedIconCode === null;
                if (currentlyAuto) {
                  const currentCode = getActivePalette('nusantara', viewMonth).code;
                  nativeSetLauncherIconPalette(currentCode);
                  showToast('Palet bulan dikunci');
                  return { ...p, selectedIconCode: currentCode };
                }
                nativeSetLauncherIconAutoMonthly();
                showToast('Mode Nusantara aktif');
                return { ...p, globalTheme: 'nusantara', selectedIconCode: null };
              });
            }}
            onChangeWidgetOpacity={(widgetOpacity) => {
              const clamped = Math.max(20, Math.min(100, widgetOpacity));
              setPrefs((p) => ({ ...p, widgetOpacity: clamped }));
              nativeSetWidgetOpacity(clamped);
            }}
            onChangeHijriMethod={(hijriMethod) => setPrefs((p) => ({ ...p, hijriMethod }))}
            onChangeHijriOffset={(hijriOffset) => setPrefs((p) => ({ ...p, hijriOffset }))}
            onToggleMaghrib={() =>
              setPrefs((p) => ({ ...p, maghribRollover: !p.maghribRollover }))
            }
            onChangeLayers={(layers) => setPrefs((p) => ({ ...p, layers }))}
            onToggleHolidays={() =>
              setPrefs((p) => ({ ...p, showHolidays: !p.showHolidays }))
            }
            onToggleIslamicNotes={() =>
              setPrefs((p) => ({ ...p, showIslamicNotes: !p.showIslamicNotes }))
            }
            onChangeWeekStart={(weekStart) => setPrefs((p) => ({ ...p, weekStart }))}
            onChangeThemeMode={(themeMode) =>
              setPrefs((p) => ({
                ...p,
                themeMode,
                isDark: themeMode === 'system' ? systemPrefersDark : themeMode === 'dark',
              }))
            }
            onChangeSplitRatio={(splitRatio) => setPrefs((p) => ({ ...p, splitRatio }))}
            onToggleHaptics={() => setPrefs((p) => ({ ...p, hapticsEnabled: !p.hapticsEnabled }))}
            onToggleDailySummary={() => {
              setPrefs((p) => {
                const next = !p.dailySummaryEnabled;
                showToast(
                  next
                    ? 'Ringkasan pagi aktif'
                    : 'Ringkasan pagi mati'
                );
                return { ...p, dailySummaryEnabled: next };
              });
            }}
            onImportEvents={(incoming) =>
              setAllEvents((prev) => mergeImportedEvents(prev, incoming))
            }
            onOpenTrash={() => navigate('trash')}
            onCheckUpdate={() => {
              if (!Capacitor.isNativePlatform()) {
                showToast(`Versi web v${APP_VERSION_NAME}`);
                return;
              }
              updateToastPhaseRef.current = null;
              void runAutoUpdate(handleUpdateStatus);
            }}
            onToast={showToast}
            storageStatus={storageStatus}
          />
        )}
      </main>

      {activeTab === 'calendar' && stretchProgress(collapse) > 0.35 && !editorOpen && (
        <button
          type="button"
          className="t-melar-handle"
          aria-label="Kembali ke tampilan normal"
          onClick={() => {
            triggerHaptic('tick', prefs.hapticsEnabled);
            springCollapse(0);
          }}
        >
          <ChevronUp size={24} strokeWidth={2.6} aria-hidden="true" />
        </button>
      )}

      {(CARD_TABS.includes(activeTab) || activeTab === 'settings') && (
        <div className="t-footer-fade" aria-hidden="true" />
      )}

      {CARD_TABS.includes(activeTab) && (
        <BottomQuickBar
          dateLabel={`${selectedDate.getDate()} ${MONTH_NAMES[prefs.lang][selectedDate.getMonth()].slice(0, 3)}`}
          selectedDate={selectedDate}
          hapticsEnabled={prefs.hapticsEnabled}
          editorOpen={editorOpen}
          onQuickAdd={handleQuickAdd}
          onToggleEditor={() => {
            if (editorOpen) {
              setEditorOpen(false);
              setEditingEvent(null);
            } else {
              handleOpenCreate(activeTab === 'reminders' ? 'reminder' : undefined);
            }
          }}
        />
      )}

      {whatsNew && (
        <div
          className="t-whatsnew-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Apa yang Baru"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              markWhatsNewSeen(whatsNew.version);
              setWhatsNew(null);
            }
          }}
        >
          <div className="t-whatsnew-card">
            <p className="t-whatsnew-eyebrow">Tanggalan v{whatsNew.version}</p>
            <h2 className="t-whatsnew-title">Apa yang Baru</h2>
            <ul className="t-whatsnew-list">
              {whatsNew.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <button
              type="button"
              className="t-whatsnew-close"
              onClick={() => {
                markWhatsNewSeen(whatsNew.version);
                setWhatsNew(null);
              }}
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {!drawerOpen && !editorOpen && !searchOpen && (
        <div className="t-drawer-edge-strip" aria-hidden="true" />
      )}

      <AppDrawer
        ref={drawerRef}
        open={drawerOpen}
        onSetOpen={setDrawerOpen}
        activeTab={activeTab}
        calendars={calendars}
        trashCount={trashEvents.length}
        syncSubtitle={
          deviceSyncLastAt
            ? `Terakhir ${new Date(deviceSyncLastAt).toLocaleString('id-ID', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}`
            : 'Kalender perangkat'
        }
        syncing={deviceSyncing}
        visibleCategories={prefs.visibleCategories}
        showHolidays={prefs.showHolidays}
        hapticsEnabled={prefs.hapticsEnabled}
        onClose={() => setDrawerOpen(false)}
        onNavigate={navigate}
        onSyncNow={() => void handleQuickDeviceSync()}
        onToggleCategory={(category) =>
          setPrefs((p) => ({
            ...p,
            visibleCategories: {
              ...p.visibleCategories,
              [category]: p.visibleCategories[category] === false,
            },
          }))
        }
        onToggleHolidays={() => setPrefs((p) => ({ ...p, showHolidays: !p.showHolidays }))}
      />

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

      {/* Detail acara (poin 4): ketuk kartu acara membuka lembar ini */}
      {detailEvent && (
        <EventDetailSheet
          ev={detailEvent.ev}
          occurrenceDateKey={detailEvent.occurrenceDateKey}
          whenLabel={(() => {
            const key = detailEvent.occurrenceDateKey ?? detailEvent.ev.date;
            const [y, m, d] = key.split('-').map(Number);
            const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
            const time = detailEvent.ev.time
              ? ` · ${detailEvent.ev.time.replace(':', '.')}${detailEvent.ev.endTime ? `–${detailEvent.ev.endTime.replace(':', '.')}` : ''}`
              : ' · Seharian';
            return `${WEEKDAY_FULL[prefs.lang][dt.getDay()]}, ${dt.getDate()} ${MONTH_NAMES[prefs.lang][dt.getMonth()]} ${dt.getFullYear()}${time}`;
          })()}
          onEdit={handleOpenEdit}
          onDelete={handleDeleteEvent}
          onRemoveAttachment={handleRemoveAttachment}
          onToast={showToast}
          onClose={() => setDetailEvent(null)}
        />
      )}

      {/* Pilihan cakupan ubah acara berulang: kejadian ini vs seluruh seri */}
      {scopeChoice && (
        <div
          className="t-sheet-backdrop is-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Ubah acara berulang"
          onClick={(e) => {
            if (e.target === e.currentTarget) setScopeChoice(null);
          }}
        >
          <div className="t-sheet-panel" style={{ maxWidth: 460 }}>
            <h3 className="font-display font-bold text-lg">Ubah acara berulang</h3>
            <p className="text-sm mt-1" style={{ color: 'var(--t-on-surface-muted)' }}>
              "{scopeChoice.ev.title}" berulang. Perubahan ini berlaku untuk yang mana?
            </p>
            <div className="flex flex-col gap-2" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="t-scope-option"
                onClick={() => chooseEditScope('occurrence')}
              >
                <b>Hanya kejadian ini</b>
                <small>
                  {(() => {
                    const [y, m, d] = scopeChoice.occurrenceDateKey.split('-').map(Number);
                    const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
                    return `Tanggal ${dt.getDate()} ${MONTH_NAMES[prefs.lang][dt.getMonth()]} ${dt.getFullYear()} saja yang berubah; kejadian lain dalam seri tetap seperti semula.`;
                  })()}
                </small>
              </button>
              <button
                type="button"
                className="t-scope-option"
                onClick={() => chooseEditScope('series')}
              >
                <b>Seluruh seri</b>
                <small>Semua kejadian dalam seri ini ikut berubah.</small>
              </button>
              <button
                type="button"
                className="t-option-pill"
                onClick={() => setScopeChoice(null)}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* S05 Event Editor Modal (Create & Edit) */}
      {editorOpen && (
        <QuickAddModal
          defaultDate={selectedDate}
          editingEvent={editingEvent}
          editScope={editScope}
          occurrenceDateKey={editOccurrenceKey}
          defaultCategory={editorCategory}
          lang={prefs.lang}
          hapticsEnabled={prefs.hapticsEnabled}
          defaultReminderMinutes={prefs.defaultReminderMinutes}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onClose={() => {
            setEditorOpen(false);
            setEditingEvent(null);
            setEditScope('series');
            setEditOccurrenceKey(undefined);
          }}
        />
      )}

      {!isOnline && (
        <div
          className={`t-toast is-offline${CARD_TABS.includes(activeTab) && !editorOpen ? ' has-floating-bar' : ' no-floating-bar'}`}
        >
          Mode offline · Data lokal
        </div>
      )}

      {toastMsg && (
        <div
          className={`t-toast${CARD_TABS.includes(activeTab) && !editorOpen ? ' has-floating-bar' : ' no-floating-bar'}`}
          role="status"
          aria-live="polite"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
