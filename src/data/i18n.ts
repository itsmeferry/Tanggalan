export type LangCode = 'jv' | 'id' | 'en';

export interface LanguageOption {
  code: LangCode;
  label: string;
  nativeNote: string;
}

/**
 * Regional-first order with zero country flags (locked UI rule).
 */
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'jv', label: 'Basa Jawa', nativeNote: 'Krama / Ngoko alus' },
  { code: 'id', label: 'Bahasa Indonesia', nativeNote: 'Bahasa nasional' },
  { code: 'en', label: 'English', nativeNote: 'International' },
];

export const MONTH_NAMES: Record<LangCode, string[]> = {
  jv: [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ],
  id: [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
};

export const WEEKDAY_SHORT: Record<LangCode, string[]> = {
  jv: ['Min', 'Sen', 'Sel', 'Reb', 'Kem', 'Jum', 'Set'],
  id: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const WEEKDAY_FULL: Record<LangCode, string[]> = {
  jv: ['Minggu', 'Senen', 'Selasa', 'Rebo', 'Kemis', 'Jemuah', 'Setu'],
  id: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

export const UI_TEXT: Record<
  LangCode,
  {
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
  }
> = {
  jv: {
    navCalendar: 'Kalender',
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
    quickAddPlaceholder: 'Tuladha: "Selamatan sesuk 19:00" utawa "Arisan 15 Jan"',
    save: 'Simpen',
    cancel: 'Wurung',
    delete: 'Busek',
    confirmDeleteTitle: 'Busek acara iki?',
    confirmDeleteBody: 'Acara bakal ilang permanen saka panyimpenan lokal.',
    exportPngLight: 'Kartu PNG Terang',
    exportPngDark: 'Kartu PNG Peteng',
    exportIcs: 'Ekspor .ics',
    importIcs: 'Impor .ics',
    weton: 'Weton',
    neptu: 'Neptu',
    hijriDate: 'Hijriah',
    javaDate: 'Taun Jawa',
    wuku: 'Wuku',
    windu: 'Windu',
    pranataMangsa: 'Pranata Mangsa',
    pancasuda: 'Pancasuda',
    shio: 'Shio',
    zodiac: 'Zodiak',
    weekOfYear: 'Minggu',
    dayOfYear: 'Dina kaping',
    daysLeft: 'Sisa dina',
    sunnahFasting: 'Pasa Sunnah',
    sacredMonth: 'Sasi Haram',
    sidangIsbat: 'Ngenteni sidang isbat',
    culturalNote: 'Cathetan Budaya',
    islamicNotesTitle: 'Cathetan Penting Dina Islam',
    longWeekends: 'Prei Dawa 2027',
    language: 'Basa',
    region: 'Wilayah Prei',
    hijriMethod: 'Cara Etung Hijriah',
    hijriOffset: 'Koreksi Dina',
    maghribRollover: 'Ganti dina sawise Maghrib',
    displayLayers: 'Lapisan Tampilan',
    splitRatio: 'Rasio Layar Amba',
    darkMode: 'Mode Peteng',
    haptics: 'Getar Alus',
    dailySummaryNotif: 'Ringkesan saben esuk',
    launcherIcons: 'Ikon Aplikasi (14 Werna)',
    monochromePreview: 'Lapisan Monokrom',
    safeZone: 'Zona Aman 60%',
    downloadSvg: 'Undhuh SVG',
    dateDiff: 'Selisih Dina',
    addSubtract: 'Tambah / Kurang Dina',
    workingDays: 'Dina Kerja',
    selamatanCalc: 'Etungan Selamatan',
    ageCalc: 'Etungan Umur',
    cekWeton: 'Cek Weton & Jodoh',
    installApp: 'Pasang Aplikasi',
    savedToast: 'Acara wis kasimpen',
    updatedToast: 'Acara wis diowahi',
    deletedToast: 'Acara wis dibusek',
    movedToast: 'Acara dipindhah',
    copiedToast: 'Wis kasil diundhuh',
    highlightFullDay: 'Sorot acara sedina penuh',
    searchTitle: 'Golek Acara & Dina Penting',
    searchPlaceholder: 'Golek acara, prei, utawa pasa...',
    keyEventsLabel: 'Dina Penting',
    keyEventsAll: 'Kabeh',
    noSearchResults: 'Ora ana asil sing cocog.',
    widgetTransparency: 'Transparansi Widget Wulan',
    widgetTransparencyDesc: 'Setel bening latar widget layar ngarep supaya selaras karo wallpaper.',
  },
  id: {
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
    launcherIcons: 'Paket Ikon Dinamis (14 Warna)',
    monochromePreview: 'Lapisan Monokrom',
    safeZone: 'Zona Aman 60%',
    downloadSvg: 'Unduh SVG',
    dateDiff: 'Selisih Tanggal',
    addSubtract: 'Tambah / Kurang Hari',
    workingDays: 'Hari Kerja',
    selamatanCalc: 'Kalkulator Selamatan',
    ageCalc: 'Kalkulator Usia',
    cekWeton: 'Cek Weton & Kecocokan',
    installApp: 'Pasang Aplikasi',
    savedToast: 'Acara berhasil disimpan',
    updatedToast: 'Acara berhasil diperbarui',
    deletedToast: 'Acara berhasil dihapus',
    movedToast: 'Acara berhasil dipindahkan',
    copiedToast: 'Berhasil diunduh',
    highlightFullDay: 'Highlight full-day events',
    searchTitle: 'Cari Acara & Momen Penting',
    searchPlaceholder: 'Cari acara, libur nasional, atau puasa...',
    keyEventsLabel: 'Key events',
    keyEventsAll: 'Semua',
    noSearchResults: 'Tidak ada jadwal yang cocok.',
    widgetTransparency: 'Transparansi Widget Bulan',
    widgetTransparencyDesc: 'Atur tingkat transparansi latar widget kalender bulanan agar menyatu dengan wallpaper.',
  },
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
    sidangIsbat: 'Awaiting sidang isbat',
    culturalNote: 'Cultural Note',
    islamicNotesTitle: 'Catatan Penting Hari Islam',
    longWeekends: 'Long Weekend Streaks',
    language: 'Language',
    region: 'Holiday Region',
    hijriMethod: 'Hijri Calculation Method',
    hijriOffset: 'Day Offset',
    maghribRollover: 'Sunset (Maghrib) rollover',
    displayLayers: 'Calendar Layers',
    splitRatio: 'Desktop Split Ratio',
    darkMode: 'Dark Mode',
    haptics: 'Micro-Haptics',
    dailySummaryNotif: 'Morning Daily Summary',
    launcherIcons: 'Dynamic Icon Pack (14 Colors)',
    monochromePreview: 'Monochrome Layer',
    safeZone: '60% Safe Zone',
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
    copiedToast: 'Downloaded successfully',
    highlightFullDay: 'Highlight full-day events',
    searchTitle: 'Search Events & Key Dates',
    searchPlaceholder: 'Search events, holidays, or fasting days...',
    keyEventsLabel: 'Key events',
    keyEventsAll: 'All',
    noSearchResults: 'No matching events found.',
    widgetTransparency: 'Month Widget Transparency',
    widgetTransparencyDesc: 'Adjust the home-screen month widget backdrop opacity to blend with your wallpaper.',
  },
};
