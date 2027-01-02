import type { HolidayRegion } from './holidays';

export type LangCode =
  | 'id'
  | 'en'
  | 'ms'
  | 'jv'
  | 'su'
  | 'ma'
  | 'mi'
  | 'bj'
  | 'ba'
  | 'bt'
  | 'sa'
  | 'bu';

export type LanguageGroup = 'primary' | 'regional';

export interface LanguageOption {
  code: LangCode;
  badge: string;
  label: string;
  nativeNote: string;
  group: LanguageGroup;
}

/**
 * 12 languages split into 2 clean card groups (TGL-044, zero country flags).
 */
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  // Group 1: Indonesia & Internasional
  { code: 'id', badge: 'ID', label: 'Bahasa Indonesia', nativeNote: 'Bahasa nasional', group: 'primary' },
  { code: 'en', badge: 'EN', label: 'English', nativeNote: 'International', group: 'primary' },
  { code: 'ms', badge: 'MS', label: 'Bahasa Melayu', nativeNote: 'Malaysia & serantau', group: 'primary' },
  // Group 2: Bahasa Daerah Nusantara
  { code: 'jv', badge: 'JV', label: 'Basa Jawa', nativeNote: 'Ngoko / Krama alus', group: 'regional' },
  { code: 'su', badge: 'SU', label: 'Basa Sunda', nativeNote: 'Priangan / Loma', group: 'regional' },
  { code: 'ma', badge: 'MA', label: 'Basa Madura', nativeNote: 'Madhura / Alos', group: 'regional' },
  { code: 'mi', badge: 'MI', label: 'Baso Minangkabau', nativeNote: 'Ranah Minang', group: 'regional' },
  { code: 'bj', badge: 'BJ', label: 'Bahasa Banjar', nativeNote: 'Kalimantan Selatan', group: 'regional' },
  { code: 'ba', badge: 'BA', label: 'Basa Bali', nativeNote: 'Bali / Alus', group: 'regional' },
  { code: 'bt', badge: 'BT', label: 'Hata Batak', nativeNote: 'Toba / Sumatera Utara', group: 'regional' },
  { code: 'sa', badge: 'SA', label: 'Basa Sasak', nativeNote: 'Lombok / NTB', group: 'regional' },
  { code: 'bu', badge: 'BU', label: 'Basa Ugi (Bugis)', nativeNote: 'Sulawesi Selatan', group: 'regional' },
];

export const LANGUAGE_GROUP_PRIMARY = LANGUAGE_OPTIONS.filter((o) => o.group === 'primary');
export const LANGUAGE_GROUP_REGIONAL = LANGUAGE_OPTIONS.filter((o) => o.group === 'regional');

export function isValidLangCode(v: unknown): v is LangCode {
  return typeof v === 'string' && LANGUAGE_OPTIONS.some((o) => o.code === v);
}

/**
 * TGL-045: Holiday region is derived automatically from the active language:
 * - MS -> Malaysia (MY)
 * - EN -> Singapore / International (SG)
 * - ID & all 9 Nusantara regional languages -> Indonesia SKB 3 Menteri (ID)
 */
export function getHolidayRegionForLang(lang: LangCode): HolidayRegion {
  if (lang === 'ms') return 'MY';
  if (lang === 'en') return 'SG';
  return 'ID';
}

export function getHolidayRegionLabel(region: HolidayRegion): string {
  if (region === 'MY') return 'Malaysia (Cuti Umum)';
  if (region === 'SG') return 'Singapore / International';
  return 'Indonesia (SKB 3 Menteri)';
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_MS = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

export const MONTH_NAMES: Record<LangCode, string[]> = {
  id: MONTHS_ID,
  en: MONTHS_EN,
  ms: MONTHS_MS,
  jv: MONTHS_ID,
  su: MONTHS_ID,
  ma: MONTHS_ID,
  mi: MONTHS_ID,
  bj: MONTHS_ID,
  ba: MONTHS_ID,
  bt: MONTHS_ID,
  sa: MONTHS_ID,
  bu: MONTHS_ID,
};

const WD_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WD_FULL_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const WEEKDAY_SHORT: Record<LangCode, string[]> = {
  id: WD_SHORT_ID,
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ms: ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'],
  jv: ['Min', 'Sen', 'Sel', 'Reb', 'Kem', 'Jum', 'Set'],
  su: ['Min', 'Sen', 'Sal', 'Reb', 'Kem', 'Jum', 'Sap'],
  ma: ['Mng', 'Snn', 'Sls', 'Rbb', 'Kms', 'Jmt', 'Sbt'],
  mi: ['Aht', 'Snn', 'Sls', 'Rab', 'Kam', 'Jum', 'Sab'],
  bj: ['Mng', 'Snn', 'Sls', 'Rbu', 'Kms', 'Jmt', 'Sbt'],
  ba: ['Red', 'Com', 'Ang', 'Bud', 'Wra', 'Suk', 'San'],
  bt: ['Mng', 'Snn', 'Sls', 'Rbu', 'Kms', 'Jmt', 'Sbt'],
  sa: ['Aht', 'Snn', 'Sls', 'Rbu', 'Kms', 'Jmt', 'Sbt'],
  bu: ['Ahd', 'Snn', 'Sls', 'Rbu', 'Kms', 'Jmt', 'Sbt'],
};

export const WEEKDAY_FULL: Record<LangCode, string[]> = {
  id: WD_FULL_ID,
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'],
  jv: ['Minggu', 'Senen', 'Selasa', 'Rebo', 'Kemis', 'Jemuah', 'Setu'],
  su: ['Minggu', 'Senen', 'Salasa', 'Rebo', 'Kemis', 'Jumaah', 'Saptu'],
  ma: ['Mènggu', 'Sennèn', 'Salasa', 'Rebbhu', 'Kemmis', 'Jumaat', 'Sabto'],
  mi: ['Ahad', 'Sinayan', 'Salasa', 'Raba’a', 'Kamih', 'Juma’ik', 'Sabtu'],
  bj: ['Minggu', 'Sinin', 'Salasa', 'Arba', 'Kamis', 'Jumahat', 'Saptu'],
  ba: ['Redite', 'Soma', 'Anggara', 'Buda', 'Wraspati', 'Sukra', 'Saniscara'],
  bt: ['Minggu', 'Senen', 'Salasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  sa: ['Ahad', 'Senin', 'Selasa', 'Rebo', 'Kemis', 'Jumat', 'Sabtu'],
  bu: ['Ahad', 'Aseneng', 'Salasa', 'Araba', 'Kamisi', 'Juma', 'Sattu'],
};

export interface UITextBundle {
  navCalendar: string;
  navYear: string;
  navHolidays: string;
  navTools: string;
  navSettings: string;
  today: string;
  addEvent: string;
  editEvent: string;
  holidays: string;
  cutiBersama: string;
  events: string;
  noEvents: string;
  quickAddPlaceholder: string;
  save: string;
  cancel: string;
  delete: string;
  confirmDeleteTitle: string;
  confirmDeleteBody: string;
  exportPngLight: string;
  exportPngDark: string;
  exportIcs: string;
  importIcs: string;
  weton: string;
  neptu: string;
  hijriDate: string;
  javaDate: string;
  wuku: string;
  windu: string;
  pranataMangsa: string;
  pancasuda: string;
  shio: string;
  zodiac: string;
  weekOfYear: string;
  dayOfYear: string;
  daysLeft: string;
  sunnahFasting: string;
  sacredMonth: string;
  sidangIsbat: string;
  culturalNote: string;
  islamicNotesTitle: string;
  longWeekends: string;
  language: string;
  region: string;
  hijriMethod: string;
  hijriOffset: string;
  maghribRollover: string;
  displayLayers: string;
  splitRatio: string;
  darkMode: string;
  haptics: string;
  dailySummaryNotif: string;
  launcherIcons: string;
  monochromePreview: string;
  safeZone: string;
  downloadSvg: string;
  dateDiff: string;
  addSubtract: string;
  workingDays: string;
  selamatanCalc: string;
  ageCalc: string;
  cekWeton: string;
  installApp: string;
  savedToast: string;
  updatedToast: string;
  deletedToast: string;
  movedToast: string;
  copiedToast: string;
  highlightFullDay: string;
  searchTitle: string;
  searchPlaceholder: string;
  keyEventsLabel: string;
  keyEventsAll: string;
  noSearchResults: string;
  widgetTransparency: string;
  widgetTransparencyDesc: string;
  // Sesi #10 Settings & Sub-page labels
  settingsTitle: string;
  backLabel: string;
  secTheme: string;
  secDisplay: string;
  secWidget: string;
  secNotif: string;
  secData: string;
  syncAuto: string;
  themeHeroNote: string;
  nusantaraAuto: string;
  nusantaraAutoDesc: string;
  modeScreen: string;
  modeLight: string;
  modeDark: string;
  modeSystem: string;
  weekStart: string;
  monday: string;
  sunday: string;
  langGroupPrimary: string;
  langGroupRegional: string;
  langActive: string;
  hijriLabel: string;
  hijriDesc: string;
  pasaranLabel: string;
  pasaranDesc: string;
  advancedDisplay: string;
  advancedNotif: string;
  advancedApp: string;
  autoHoliday: string;
  autoWeather: string;
  autoWeatherDesc: string;
  widgetOpacity: string;
  widgetSub: string;
  defaultReminder: string;
  defaultReminderDesc: string;
  holidaysToggle: string;
  islamicNotesToggle: string;
  islamicNotesDesc: string;
  exportImport: string;
  exportImportDesc: string;
  trash: string;
  trashDesc: string;
  checkUpdate: string;
  calendarLabel: string;
  agendaLabel: string;
  ratio50Desc: string;
  ratio70Desc: string;
  ratio90Desc: string;
}

const BASE_ID: UITextBundle = {
  navCalendar: 'Kalender',
  navYear: 'Tahun',
  navHolidays: 'Libur',
  navTools: 'Alat',
  navSettings: 'Setelan',
  today: 'Hari Ini',
  addEvent: 'Tambah Acara',
  editEvent: 'Edit Acara',
  holidays: 'Libur Nasional',
  cutiBersama: 'Cuti Bersama',
  events: 'Acara & Pengingat',
  noEvents: 'Belum ada acara pada tanggal ini.',
  quickAddPlaceholder: 'Contoh: "Rapat besok 09:00" atau "Selamatan 15 Jan 19:30"',
  save: 'Simpan',
  cancel: 'Batal',
  delete: 'Hapus',
  confirmDeleteTitle: 'Hapus acara ini?',
  confirmDeleteBody: 'Acara akan dihapus permanen dari penyimpanan lokal perangkat.',
  exportPngLight: 'Kartu PNG Terang',
  exportPngDark: 'Kartu PNG Gelap',
  exportIcs: 'Ekspor .ics',
  importIcs: 'Impor .ics',
  weton: 'Weton',
  neptu: 'Neptu',
  hijriDate: 'Hijriah',
  javaDate: 'Kalender Jawa',
  wuku: 'Wuku',
  windu: 'Windu',
  pranataMangsa: 'Pranata Mangsa',
  pancasuda: 'Pancasuda',
  shio: 'Shio',
  zodiac: 'Zodiak',
  weekOfYear: 'Minggu ke',
  dayOfYear: 'Hari ke',
  daysLeft: 'Sisa hari',
  sunnahFasting: 'Puasa Sunnah',
  sacredMonth: 'Bulan Haram',
  sidangIsbat: 'Menunggu sidang isbat',
  culturalNote: 'Catatan Budaya',
  islamicNotesTitle: 'Catatan Penting Hari Islam',
  longWeekends: 'Rekomendasi Long Weekend',
  language: 'Bahasa',
  region: 'Wilayah Hari Libur',
  hijriMethod: 'Metode Hitung Hijriah',
  hijriOffset: 'Koreksi Hari',
  maghribRollover: 'Ganti hari saat Maghrib',
  displayLayers: 'Lapisan Kalender',
  splitRatio: 'Rasio Layar Lebar',
  darkMode: 'Mode Gelap',
  haptics: 'Getar Mikro',
  dailySummaryNotif: 'Ringkasan Harian Pagi',
  launcherIcons: 'Paket Ikon Dinamis',
  monochromePreview: 'Lapisan Monokrom',
  safeZone: 'Zona Aman',
  downloadSvg: 'Unduh SVG',
  dateDiff: 'Selisih Tanggal',
  addSubtract: 'Tambah / Kurang Hari',
  workingDays: 'Hari Kerja',
  selamatanCalc: 'Kalkulator Selamatan',
  ageCalc: 'Kalkulator Usia',
  cekWeton: 'Cek Weton & Kecocokan',
  installApp: 'Pasang Aplikasi',
  savedToast: 'Acara disimpan',
  updatedToast: 'Acara diperbarui',
  deletedToast: 'Acara dihapus',
  movedToast: 'Acara dipindahkan',
  copiedToast: 'Berhasil diunduh',
  highlightFullDay: 'Highlight full-day events',
  searchTitle: 'Cari Acara & Momen Penting',
  searchPlaceholder: 'Cari acara, libur nasional, atau puasa...',
  keyEventsLabel: 'Hari Penting',
  keyEventsAll: 'Semua',
  noSearchResults: 'Tidak ada jadwal yang cocok.',
  widgetTransparency: 'Transparansi Latar Widget',
  widgetTransparencyDesc: 'Sinkron ke widget layar utama & kunci',
  settingsTitle: 'Setelan',
  backLabel: 'Kembali',
  secTheme: 'Tema & Ikon Launcher',
  secDisplay: 'Tampilan',
  secWidget: 'Widget Beranda',
  secNotif: 'Notifikasi & Hari Penting',
  secData: 'Data & Aplikasi',
  syncAuto: 'Sinkron otomatis',
  themeHeroNote: 'Ikon utama otomatis menampilkan tanggal hari ini mengikuti warna tema aktif. Widget Ikon 1×1 tetap tersedia.',
  nusantaraAuto: 'Mode Nusantara (Auto Bulanan)',
  nusantaraAutoDesc: 'Otomatis berganti palet daerah tiap bulan (01–12)',
  modeScreen: 'Mode Layar',
  modeLight: 'Terang',
  modeDark: 'Gelap',
  modeSystem: 'Sistem',
  weekStart: 'Awal Pekan',
  monday: 'Senin',
  sunday: 'Minggu',
  langGroupPrimary: 'Indonesia & Internasional',
  langGroupRegional: 'Bahasa Daerah Nusantara',
  langActive: 'Aktif',
  hijriLabel: 'Kalender Hijriah',
  hijriDesc: 'Tampil di tanggal & agenda',
  pasaranLabel: 'Pasaran & Weton Jawa',
  pasaranDesc: 'Legi, Pahing, Pon, Wage, Kliwon',
  advancedDisplay: 'Opsi tampilan lanjutan',
  advancedNotif: 'Opsi notifikasi lanjutan',
  advancedApp: 'Detail penyimpanan & riwayat versi',
  autoHoliday: 'Hari Libur Otomatis',
  autoWeather: 'Cuaca Lokal Otomatis',
  autoWeatherDesc: 'Otomatis dari lokasi perangkat',
  widgetOpacity: 'Transparansi Latar Widget',
  widgetSub: 'Sinkron ke widget layar utama & kunci',
  defaultReminder: 'Pengingat Bawaan',
  defaultReminderDesc: 'Untuk acara baru',
  holidaysToggle: 'Libur & Cuti Bersama',
  islamicNotesToggle: 'Catatan Hari Islam',
  islamicNotesDesc: 'Puasa sunnah & hari besar',
  exportImport: 'Ekspor & Impor (.ics)',
  exportImportDesc: 'Cadangkan atau pulihkan jadwal',
  trash: 'Sampah',
  trashDesc: 'Simpan sementara 30 hari',
  checkUpdate: 'Cek Pembaruan',
  calendarLabel: 'Kalender',
  agendaLabel: 'Agenda',
  ratio50Desc: 'Seimbang untuk tablet / layar lipat.',
  ratio70Desc: 'Kalender lebih luas, agenda ringkas.',
  ratio90Desc: 'Kalender penuh, agenda jadi strip tipis.',
};

const patch = (overrides: Partial<UITextBundle>): UITextBundle => ({
  ...BASE_ID,
  ...overrides,
});

export const UI_TEXT: Record<LangCode, UITextBundle> = {
  id: BASE_ID,
  en: {
    navCalendar: 'Calendar',
    navYear: 'Year',
    navHolidays: 'Holidays',
    navTools: 'Tools',
    navSettings: 'Settings',
    today: 'Today',
    addEvent: 'Add Event',
    editEvent: 'Edit Event',
    holidays: 'Public Holiday',
    cutiBersama: 'Collective Leave',
    events: 'Events & Reminders',
    noEvents: 'No events scheduled for this day.',
    quickAddPlaceholder: 'Try: "Team sync tomorrow 09:00" or "Dinner 15 Jan 19:30"',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    confirmDeleteTitle: 'Delete this event?',
    confirmDeleteBody: 'This event will be permanently removed from local storage.',
    exportPngLight: 'PNG Card (Light)',
    exportPngDark: 'PNG Card (Dark)',
    exportIcs: 'Export .ics',
    importIcs: 'Import .ics',
    weton: 'Weton',
    neptu: 'Neptu',
    hijriDate: 'Hijri',
    javaDate: 'Javanese',
    wuku: 'Wuku',
    windu: 'Windu',
    pranataMangsa: 'Pranata Mangsa',
    pancasuda: 'Pancasuda',
    shio: 'Shio',
    zodiac: 'Zodiac',
    weekOfYear: 'Week',
    dayOfYear: 'Day of year',
    daysLeft: 'Days left',
    sunnahFasting: 'Sunnah Fasting',
    sacredMonth: 'Sacred Month',
    sidangIsbat: 'Awaiting moon sighting',
    culturalNote: 'Cultural Note',
    islamicNotesTitle: 'Islamic Calendar Notes',
    longWeekends: 'Long Weekend Streaks',
    language: 'Language',
    region: 'Holiday Region',
    hijriMethod: 'Hijri Calculation Method',
    hijriOffset: 'Day Offset',
    maghribRollover: 'Sunset (Maghrib) rollover',
    displayLayers: 'Calendar Layers',
    splitRatio: 'Widescreen Split Ratio',
    darkMode: 'Dark Mode',
    haptics: 'Micro-Haptics',
    dailySummaryNotif: 'Morning Daily Summary',
    launcherIcons: 'Dynamic Icon Pack',
    monochromePreview: 'Monochrome Layer',
    safeZone: 'Safe Zone',
    downloadSvg: 'Download SVG',
    dateDiff: 'Date Difference',
    addSubtract: 'Add / Subtract Days',
    workingDays: 'Working Days',
    selamatanCalc: 'Selamatan Memorial',
    ageCalc: 'Age Calculator',
    cekWeton: 'Check Weton & Match',
    installApp: 'Install App',
    savedToast: 'Event saved',
    updatedToast: 'Event updated',
    deletedToast: 'Event deleted',
    movedToast: 'Event rescheduled',
    copiedToast: 'Downloaded',
    highlightFullDay: 'Highlight full-day events',
    searchTitle: 'Search Events & Key Dates',
    searchPlaceholder: 'Search events, holidays, or fasting days...',
    keyEventsLabel: 'Key events',
    keyEventsAll: 'All',
    noSearchResults: 'No matching events found.',
    widgetTransparency: 'Widget Backdrop Opacity',
    widgetTransparencyDesc: 'Synced to home & lock screen widgets',
    settingsTitle: 'Settings',
    backLabel: 'Back',
    secTheme: 'Theme & Launcher Icon',
    secDisplay: 'Display',
    secWidget: 'Home Widget',
    secNotif: 'Notifications & Key Dates',
    secData: 'Data & App',
    syncAuto: 'Auto-synced',
    themeHeroNote: 'Main icon automatically shows today’s date in your active theme palette. The 1×1 Icon Widget remains available.',
    nusantaraAuto: 'Nusantara Mode (Auto Monthly)',
    nusantaraAutoDesc: 'Automatically rotates regional palettes each month (01–12)',
    modeScreen: 'Display Mode',
    modeLight: 'Light',
    modeDark: 'Dark',
    modeSystem: 'System',
    weekStart: 'Start of Week',
    monday: 'Monday',
    sunday: 'Sunday',
    langGroupPrimary: 'Indonesia & International',
    langGroupRegional: 'Regional Languages',
    langActive: 'Active',
    hijriLabel: 'Hijri Calendar',
    hijriDesc: 'Shown on dates & agenda',
    pasaranLabel: 'Javanese Pasaran & Weton',
    pasaranDesc: 'Legi, Pahing, Pon, Wage, Kliwon',
    advancedDisplay: 'Advanced display options',
    advancedNotif: 'Advanced notification options',
    advancedApp: 'Storage details & version history',
    autoHoliday: 'Automatic Holiday Region',
    autoWeather: 'Automatic Local Weather',
    autoWeatherDesc: 'Automatically uses device location',
    widgetOpacity: 'Widget Backdrop Opacity',
    widgetSub: 'Synced to home & lock screen widgets',
    defaultReminder: 'Default Reminder',
    defaultReminderDesc: 'For new events',
    holidaysToggle: 'Holidays & Leave',
    islamicNotesToggle: 'Islamic Calendar Notes',
    islamicNotesDesc: 'Sunnah fasting & key dates',
    exportImport: 'Export & Import (.ics)',
    exportImportDesc: 'Backup or restore schedules',
    trash: 'Trash',
    trashDesc: 'Kept temporarily for 30 days',
    checkUpdate: 'Check Updates',
    calendarLabel: 'Calendar',
    agendaLabel: 'Agenda',
    ratio50Desc: 'Balanced for tablet / foldable.',
    ratio70Desc: 'Wider calendar, compact agenda.',
    ratio90Desc: 'Full calendar, slim agenda strip.',
  },
  ms: patch({
    navHolidays: 'Cuti',
    navTools: 'Alatan',
    navSettings: 'Tetapan',
    today: 'Hari Ini',
    addEvent: 'Tambah Acara',
    editEvent: 'Sunting Acara',
    holidays: 'Cuti Umum',
    cutiBersama: 'Cuti Bersama',
    events: 'Acara & Peringatan',
    noEvents: 'Tiada acara pada tarikh ini.',
    save: 'Simpan',
    cancel: 'Batal',
    delete: 'Padam',
    settingsTitle: 'Tetapan',
    backLabel: 'Kembali',
    secTheme: 'Tema & Ikon Pelancar',
    secDisplay: 'Paparan',
    secWidget: 'Widget Utama',
    secNotif: 'Pemberitahuan & Hari Penting',
    secData: 'Data & Aplikasi',
    syncAuto: 'Segerak automatik',
    themeHeroNote: 'Ikon utama secara automatik memaparkan tarikh hari ini mengikut warna tema aktif. Widget Ikon 1×1 kekal tersedia.',
    nusantaraAuto: 'Mod Nusantara (Auto Bulanan)',
    nusantaraAutoDesc: 'Tukar palet daerah secara automatik setiap bulan (01–12)',
    modeScreen: 'Mod Paparan',
    modeLight: 'Cerah',
    modeDark: 'Gelap',
    modeSystem: 'Sistem',
    weekStart: 'Mula Minggu',
    monday: 'Isnin',
    sunday: 'Ahad',
    langGroupPrimary: 'Indonesia & Antarabangsa',
    langGroupRegional: 'Bahasa Daerah Nusantara',
    langActive: 'Aktif',
    hijriLabel: 'Kalendar Hijrah',
    hijriDesc: 'Papar pada tarikh & agenda',
    pasaranLabel: 'Pasaran & Weton Jawa',
    advancedDisplay: 'Pilihan paparan lanjutan',
    advancedNotif: 'Pilihan pemberitahuan lanjutan',
    autoHoliday: 'Cuti Umum Automatik',
    autoWeather: 'Cuaca Tempatan Automatik',
    widgetOpacity: 'Kelegapan Latar Widget',
    widgetSub: 'Segerak ke widget skrin utama & kunci',
    defaultReminder: 'Peringatan Lalai',
    defaultReminderDesc: 'Untuk acara baharu',
    holidaysToggle: 'Cuti Umum & Bersama',
    exportImport: 'Eksport & Import (.ics)',
    exportImportDesc: 'Sandar atau pulihkan jadual',
    trash: 'Sampah',
    trashDesc: 'Disimpan sementara 30 hari',
    checkUpdate: 'Semak Kemas Kini',
    calendarLabel: 'Kalendar',
    agendaLabel: 'Agenda',
    ratio50Desc: 'Seimbang untuk tablet / skrin lipat.',
    ratio70Desc: 'Kalendar lebih luas, agenda ringkas.',
    ratio90Desc: 'Kalendar penuh, agenda jadi jalur nipis.',
  }),
  jv: patch({
    navYear: 'Taun',
    navHolidays: 'Prei',
    navTools: 'Etung',
    navSettings: 'Setelan',
    today: 'Dina Iki',
    addEvent: 'Tambah Acara',
    editEvent: 'Owah Acara',
    holidays: 'Dina Prei Nasional',
    cutiBersama: 'Cuti Bareng',
    events: 'Acara & Pangeling',
    noEvents: 'Durung ana acara ing dina iki.',
    save: 'Simpen',
    cancel: 'Wurung',
    delete: 'Busek',
    language: 'Basa',
    settingsTitle: 'Setelan',
    backLabel: 'Balik',
    secTheme: 'Tema & Ikon Aplikasi',
    secDisplay: 'Tampilan',
    secWidget: 'Widget Layar Ngarep',
    secNotif: 'Pangeling & Dina Penting',
    secData: 'Data & Aplikasi',
    syncAuto: 'Sinkron otomatis',
    themeHeroNote: 'Ikon utama otomatis nampilake tanggal dina iki manut warna tema aktif. Widget Ikon 1×1 tetep cumawis.',
    nusantaraAuto: 'Mode Nusantara (Auto Sasi)',
    nusantaraAutoDesc: 'Otomatis ganti palet daerah saben sasi (01–12)',
    modeScreen: 'Mode Layar',
    modeLight: 'Padhang',
    modeDark: 'Peteng',
    modeSystem: 'Sistem',
    weekStart: 'Wiwitan Minggu',
    monday: 'Senen',
    sunday: 'Minggu',
    langGroupPrimary: 'Indonesia & Internasional',
    langGroupRegional: 'Basa Daerah Nusantara',
    langActive: 'Aktif',
    hijriLabel: 'Kalender Hijriah',
    hijriDesc: 'Katampil ing tanggal & agenda',
    pasaranLabel: 'Pasaran & Weton Jawa',
    advancedDisplay: 'Opsi tampilan lanjutan',
    advancedNotif: 'Opsi pangeling lanjutan',
    autoHoliday: 'Dina Prei Otomatis',
    autoWeather: 'Cuaca Lokal Otomatis',
    widgetOpacity: 'Transparansi Latar Widget',
    widgetSub: 'Sinkron menyang widget ngarep & kunci',
    defaultReminder: 'Pangeling Gawan',
    defaultReminderDesc: 'Kanggo acara anyar',
    holidaysToggle: 'Prei & Cuti Bareng',
    islamicNotesToggle: 'Cathetan Dina Islam',
    islamicNotesDesc: 'Pasa sunnah & dina gedhe',
    trash: 'Sampah',
    trashDesc: 'Disimpen sauntara 30 dina',
    checkUpdate: 'Cek Anyar',
    calendarLabel: 'Kalender',
    agendaLabel: 'Agenda',
  }),
  su: patch({
    navYear: 'Taun',
    navHolidays: 'Peré',
    navTools: 'Parabot',
    navSettings: 'Setélan',
    today: 'Dinten Ieu',
    addEvent: 'Tambih Acara',
    holidays: 'Poé Peré Nasional',
    cutiBersama: 'Cuti Babarengan',
    events: 'Acara & Pangéling',
    noEvents: 'Teu acan aya acara dina kaping ieu.',
    save: 'Simpen',
    cancel: 'Batal',
    delete: 'Hapus',
    language: 'Basa',
    settingsTitle: 'Setélan',
    backLabel: 'Balik',
    secTheme: 'Téma & Ikon Aplikasi',
    secDisplay: 'Tampilan',
    modeScreen: 'Mode Layar',
    modeLight: 'Caang',
    modeDark: 'Poék',
    modeSystem: 'Sistem',
    weekStart: 'Awal Minggu',
    monday: 'Senén',
    sunday: 'Minggu',
    langActive: 'Aktif',
    advancedDisplay: 'Opsi tampilan lanjutan',
    checkUpdate: 'Pariksa Anyar',
  }),
  ma: patch({
    today: 'Arè Rèya',
    navSettings: 'Setèlan',
    settingsTitle: 'Setèlan',
    language: 'Basa',
    noEvents: 'Ghita’ bâḍâ acara è tangghâl rèya.',
    langActive: 'Aktif',
  }),
  mi: patch({
    today: 'Hari Ko',
    navSettings: 'Setelan',
    settingsTitle: 'Setelan',
    language: 'Baso',
    noEvents: 'Alun ado acara pado tanggal ko.',
    langActive: 'Aktif',
  }),
  bj: patch({
    today: 'Hari Ini',
    navSettings: 'Setelan',
    settingsTitle: 'Setelan',
    language: 'Bahasa',
    noEvents: 'Balum ada acara di tanggal ini.',
    langActive: 'Aktif',
  }),
  ba: patch({
    today: 'Rahinane Mangkin',
    navSettings: 'Setelan',
    settingsTitle: 'Setelan',
    language: 'Basa',
    noEvents: 'Durung wenten acara ring tanggal puniki.',
    langActive: 'Aktif',
  }),
  bt: patch({
    today: 'Sadari On',
    navSettings: 'Setelan',
    settingsTitle: 'Setelan',
    language: 'Hata',
    noEvents: 'Ndang adong ulaon di tanggal on.',
    langActive: 'Aktif',
  }),
  sa: patch({
    today: 'Jelo Niki',
    navSettings: 'Setelan',
    settingsTitle: 'Setelan',
    language: 'Basa',
    noEvents: 'Ndeqman araq acara leq tanggal niki.',
    langActive: 'Aktif',
  }),
  bu: patch({
    today: 'Essoéwé',
    navSettings: 'Setelan',
    settingsTitle: 'Setelan',
    language: 'Basa',
    noEvents: 'Dé’pa gaga acara ri tanggaléwé.',
    langActive: 'Aktif',
  }),
};
