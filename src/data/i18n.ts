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
    navCalc: string;
    navThemes: string;
    navSettings: string;
    today: string;
    addEvent: string;
    holidays: string;
    cutiBersama: string;
    events: string;
    noEvents: string;
    quickAddPlaceholder: string;
    save: string;
    cancel: string;
    delete: string;
    exportPng: string;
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
    longWeekends: string;
    language: string;
    hijriMethod: string;
    hijriOffset: string;
    maghribRollover: string;
    displayLayers: string;
    splitRatio: string;
    darkMode: string;
    haptics: string;
    launcherIcons: string;
    monochromePreview: string;
    safeZone: string;
    downloadSvg: string;
    dateDiff: string;
    addSubtract: string;
    workingDays: string;
    selamatanCalc: string;
    installApp: string;
    savedToast: string;
    movedToast: string;
    copiedToast: string;
  }
> = {
  jv: {
    navCalendar: 'Tanggalan',
    navCalc: 'Etungan',
    navThemes: 'Tema & Ikon',
    navSettings: 'Setelan',
    today: 'Dina Iki',
    addEvent: 'Tambah Acara',
    holidays: 'Dina Prei Nasional',
    cutiBersama: 'Cuti Bareng',
    events: 'Acara & Pangeling',
    noEvents: 'Durung ana acara ing dina iki.',
    quickAddPlaceholder: 'Tuladha: "Selamatan sesuk 19:00" utawa "Arisan 15 Jan"',
    save: 'Simpen',
    cancel: 'Wurung',
    delete: 'Busek',
    exportPng: 'Kartu WhatsApp',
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
    longWeekends: 'Prei Dawa 2027',
    language: 'Basa',
    hijriMethod: 'Cara Etung Hijriah',
    hijriOffset: 'Koreksi Dina',
    maghribRollover: 'Ganti dina sawise Maghrib',
    displayLayers: 'Lapisan Tampilan',
    splitRatio: 'Rasio Layar Amba',
    darkMode: 'Mode Peteng',
    haptics: 'Getar Alus',
    launcherIcons: 'Ikon Aplikasi (14 Werna)',
    monochromePreview: 'Lapisan Monokrom',
    safeZone: 'Zona Aman 60%',
    downloadSvg: 'Undhuh SVG',
    dateDiff: 'Selisih Dina',
    addSubtract: 'Tambah / Kurang Dina',
    workingDays: 'Dina Kerja',
    selamatanCalc: 'Etungan Selamatan',
    installApp: 'Pasang Aplikasi',
    savedToast: 'Acara wis kasimpen',
    movedToast: 'Acara dipindhah',
    copiedToast: 'Wis kasil diundhuh',
  },
  id: {
    navCalendar: 'Kalender',
    navCalc: 'Kalkulator',
    navThemes: 'Tema & Ikon',
    navSettings: 'Pengaturan',
    today: 'Hari Ini',
    addEvent: 'Tambah Acara',
    holidays: 'Libur Nasional',
    cutiBersama: 'Cuti Bersama',
    events: 'Acara & Pengingat',
    noEvents: 'Belum ada acara pada tanggal ini.',
    quickAddPlaceholder: 'Contoh: "Rapat besok 09:00" atau "Selamatan 15 Jan 19:30"',
    save: 'Simpan',
    cancel: 'Batal',
    delete: 'Hapus',
    exportPng: 'Kartu WhatsApp',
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
    longWeekends: 'Rekomendasi Long Weekend 2027',
    language: 'Bahasa',
    hijriMethod: 'Metode Hitung Hijriah',
    hijriOffset: 'Koreksi Hari',
    maghribRollover: 'Ganti hari saat Maghrib',
    displayLayers: 'Lapisan Kalender',
    splitRatio: 'Rasio Layar Lebar',
    darkMode: 'Mode Gelap',
    haptics: 'Getar Mikro',
    launcherIcons: 'Paket Ikon Dinamis (14 Warna)',
    monochromePreview: 'Lapisan Monokrom',
    safeZone: 'Zona Aman 60%',
    downloadSvg: 'Unduh SVG',
    dateDiff: 'Selisih Tanggal',
    addSubtract: 'Tambah / Kurang Hari',
    workingDays: 'Hari Kerja',
    selamatanCalc: 'Kalkulator Selamatan',
    installApp: 'Pasang Aplikasi',
    savedToast: 'Acara berhasil disimpan',
    movedToast: 'Acara berhasil dipindahkan',
    copiedToast: 'Berhasil diunduh',
  },
  en: {
    navCalendar: 'Calendar',
    navCalc: 'Calculators',
    navThemes: 'Themes & Icons',
    navSettings: 'Settings',
    today: 'Today',
    addEvent: 'Add Event',
    holidays: 'Public Holiday',
    cutiBersama: 'Collective Leave',
    events: 'Events & Reminders',
    noEvents: 'No events scheduled for this day.',
    quickAddPlaceholder: 'Try: "Team sync tomorrow 09:00" or "Dinner 15 Jan 19:30"',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    exportPng: 'WhatsApp Card',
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
    longWeekends: '2027 Long Weekends',
    language: 'Language',
    hijriMethod: 'Hijri Calculation Method',
    hijriOffset: 'Day Offset',
    maghribRollover: 'Sunset (Maghrib) rollover',
    displayLayers: 'Calendar Layers',
    splitRatio: 'Desktop Split Ratio',
    darkMode: 'Dark Mode',
    haptics: 'Micro-Haptics',
    launcherIcons: 'Dynamic Icon Pack (14 Colors)',
    monochromePreview: 'Monochrome Layer',
    safeZone: '60% Safe Zone',
    downloadSvg: 'Download SVG',
    dateDiff: 'Date Difference',
    addSubtract: 'Add / Subtract Days',
    workingDays: 'Working Days',
    selamatanCalc: 'Selamatan Memorial',
    installApp: 'Install App',
    savedToast: 'Event saved',
    movedToast: 'Event rescheduled',
    copiedToast: 'Downloaded successfully',
  },
};
