import { HOLIDAY_MAP, formatDateKey } from '../data/holidays';

export type HijriMethod = 'kemenag' | 'nu' | 'umm-al-qura' | 'khgt' | 'urfi' | 'aboge' | 'asapon';

export const HIJRI_METHODS: { id: HijriMethod; label: string; desc: string }[] = [
  { id: 'kemenag', label: 'Kemenag', desc: 'Kemenag (KHI/SKB) — bawaan. 1 Jan 2027 = 23 Rajab 1448 H, Jumat Pon.' },
  { id: 'nu', label: 'NU', desc: 'NU (LF PBNU) mengikuti ikhbar per bulan; bulan tanpa ikhbar dilabeli perkiraan mengikuti Kemenag. 1 Jan 2027 = 22 Rajab 1448 H.' },
  { id: 'umm-al-qura', label: 'Umm al-Qura', desc: 'Kalender sipil Arab Saudi (astronomis, acuan Makkah). 1 Jan 2027 = 23 Rajab 1448 H.' },
];

/** Preferensi metode lama (khgt/urfi/aboge/asapon) dipindah ke bawaan Kemenag. */
export function normalizeHijriMethod(value: unknown): HijriMethod {
  return value === 'nu' || value === 'umm-al-qura' || value === 'kemenag' ? value : 'kemenag';
}

/**
 * Ikhbar LF PBNU yang sudah diketahui: selisih tanggal NU terhadap basis
 * Kemenag per bulan Hijriah. Rajab 1448: 1 Rajab NU 11 Des 2026 (Kemenag
 * 10 Des); Sya'ban 1448: 1 Sya'ban NU 10 Jan 2027 (Kemenag 9 Jan).
 * Bulan lain belum ada ikhbarnya: perkiraan mengikuti Kemenag.
 */
const NU_IKHBAR_OFFSET_DAYS: Readonly<Record<string, number>> = {
  '1448-7': -1,
  '1448-8': -1,
};

export function isNuIkhbarKnown(hYear: number, hMonth: number): boolean {
  return `${hYear}-${hMonth}` in NU_IKHBAR_OFFSET_DAYS;
}

export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi'ul Awwal",
  "Rabi'ul Akhir",
  'Jumadil Awwal',
  'Jumadil Akhir',
  'Rajab',
  "Sya'ban",
  'Ramadan',
  'Syawwal',
  "Dzulqa'dah",
  'Dzulhijjah',
];

export const HIJRI_MONTHS_SHORT = [
  'Muh', 'Saf', 'RAw', 'RAk', 'JAw', 'JAk', 'Raj', 'Sya', 'Ram', 'Swl', 'Dzq', 'Dzh',
];

export const SASI_NAMES = [
  'Sura',
  'Sapar',
  'Mulud',
  'Bakda Mulud',
  'Jumadilawal',
  'Jumadilakhir',
  'Rejeb',
  'Ruwah',
  'Pasa',
  'Sawal',
  'Sela',
  'Besar',
];

export const SASI_CULTURAL_NOTES: Record<number, string> = {
  1: 'Malam 1 Sura — refleksi batin, tirakatan, dan tradisi jamasan pusaka.',
  2: 'Bulan Sapar — tradisi Saparan dan sedekah bumi di berbagai desa Jawa.',
  3: 'Sekaten & Grebeg Mulud — peringatan Maulid Nabi dengan gamelan pusaka.',
  4: 'Bakda Mulud — masa syukuran dan kelanjutan silaturahmi pasca Maulid.',
  5: 'Jumadilawal — masa tenang untuk berkarya dan menata perencanaan.',
  6: 'Jumadilakhir — persiapan menjelang rangkaian bulan Rajab dan Ruwah.',
  7: 'Bulan Rejeb — peringatan Isra Mikraj dan doa bersama lintas generasi.',
  8: 'Nyadran / Ruwahan — ziarah leluhur, bersih makam, dan kirim doa.',
  9: 'Bulan Pasa — tradisi Padusan, Selikuran (malam 21), dan Lailatul Qadar.',
  10: 'Grebeg Sawal — puncak Idul Fitri, halal bihalal, dan sungkeman.',
  11: 'Bulan Sela (Apit) — jeda di antara dua hari raya besar Islam.',
  12: 'Grebeg Besar — perayaan Idul Adha, kurban, dan doa haji.',
};

export const PASARAN_NAMES = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
export const PASARAN_NEPTU = [5, 9, 7, 4, 8];

export const HARI_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const HARI_NEPTU = [5, 4, 3, 7, 8, 6, 9];

export const WINDU_NAMES = ['Alip', 'Ehe', 'Jimawal', 'Je', 'Dal', 'Be', 'Wawu', 'Jimakir'];

export const WUKU_NAMES = [
  'Sinta', 'Landep', 'Wukir', 'Kurantil', 'Tolu', 'Gumbreg',
  'Warigalit', 'Warigagung', 'Julungwangi', 'Sungsang', 'Galungan', 'Kuningan',
  'Langkir', 'Mandasiya', 'Julungpujut', 'Pahang', 'Kuruwelut', 'Marakeh',
  'Tambir', 'Medangkungan', 'Maktal', 'Wuye', 'Manahil', 'Prangbakat',
  'Bala', 'Wugu', 'Wayang', 'Kulawu', 'Dukut', 'Watugunung',
];

export const SADWARA_NAMES = ['Tungle', 'Aryang', 'Wurukung', 'Paningron', 'Uwas', 'Mawulu'];
export const ASTHAWARA_NAMES = ['Sri', 'Indra', 'Guru', 'Yama', 'Ludra', 'Brahma', 'Kala', 'Uma'];
export const SANGAWARA_NAMES = ['Dangu', 'Jangur', 'Gigis', 'Nohan', 'Ogan', 'Erangan', 'Urungan', 'Tulus', 'Dadi'];

export const PANCASUDA_TABLE = [
  { name: 'Wasesa Segara', meaning: 'Berwibawa, berjiwa luas, mudah memaafkan, dan berlimpah rezeki.' },
  { name: 'Tunggak Semi', meaning: 'Rezeki selalu tumbuh kembali seperti tunas meski menghadapi ujian.' },
  { name: 'Satria Wibawa', meaning: 'Dihormati lingkungan, memiliki jiwa kepemimpinan dan keluhuran budi.' },
  { name: 'Sumur Sinaba', meaning: 'Menjadi rujukan ilmu, bijaksana, dan tempat bertanya banyak orang.' },
  { name: 'Satria Wirang', meaning: 'Ulet dan tahan uji; perlu menjaga kerendahan hati dalam bertindak.' },
  { name: 'Bumi Kapetak', meaning: 'Tekun, pekerja keras, suka ketenangan, dan kuat menahan godaan.' },
  { name: 'Lebu Katiup Angin', meaning: 'Dinamis dan berpindah-pindah; perlu keteguhan niat agar cita tercapai.' },
];

export const PRANATA_MANGSA: {
  name: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  season: string;
  sign: string;
}[] = [
  { name: 'Kasa (Kartika)', startMonth: 6, startDay: 22, endMonth: 8, endDay: 1, season: 'Kemarau awal', sign: 'Daun gugur, belalang mulai bertelur di tanah kering.' },
  { name: 'Karo (Pusa)', startMonth: 8, startDay: 2, endMonth: 8, endDay: 24, season: 'Kemarau kering', sign: 'Tanah mulai merekah, pohon randu & mangga berbunga.' },
  { name: 'Katelu (Manggasri)', startMonth: 8, startDay: 25, endMonth: 9, endDay: 17, season: 'Kemarau puncak', sign: 'Mata air mengecil, palawija dipanen, angin berembus kencang.' },
  { name: 'Kapat (Sitra)', startMonth: 9, startDay: 18, endMonth: 10, endDay: 12, season: 'Pancaroba awal', sign: 'Sumur mengering, burung manyar membuat sarang di pohon tinggi.' },
  { name: 'Kalima (Manggakala)', startMonth: 10, startDay: 13, endMonth: 11, endDay: 8, season: 'Labuh hujan', sign: 'Hujan pertama turun, pohon asam mulai bertunas muda.' },
  { name: 'Kanem (Naya)', startMonth: 11, startDay: 9, endMonth: 12, endDay: 21, season: 'Musim tanam', sign: 'Curah hujan meningkat, buah-buahan tropis mulai matang.' },
  { name: 'Kapitu (Palguna)', startMonth: 12, startDay: 22, endMonth: 2, endDay: 2, season: 'Rendeng puncak', sign: 'Hujan lebat & banjir; sungai meluap membawa lumpur subur.' },
  { name: 'Kawolu (Wisaka)', startMonth: 2, startDay: 3, endMonth: 2, endDay: 28, season: 'Rendeng akhir', sign: 'Padi mulai hijau merata, uret dan jangkrik banyak terdengar.' },
  { name: 'Kasanga (Jita)', startMonth: 3, startDay: 1, endMonth: 3, endDay: 25, season: 'Mareng awal', sign: 'Padi berbunga, tonggeret bernyanyi nyaring di senja hari.' },
  { name: 'Kadasa (Srawana)', startMonth: 3, startDay: 26, endMonth: 4, endDay: 18, season: 'Mareng tengah', sign: 'Padi menguning siap panen, angin bertiup dari tenggara.' },
  { name: 'Desta (Padrawana)', startMonth: 4, startDay: 19, endMonth: 5, endDay: 11, season: 'Mareng akhir', sign: 'Panen raya berakhir, burung-burung mengerami telur.' },
  { name: 'Saddha (Asuji)', startMonth: 5, startDay: 12, endMonth: 6, endDay: 21, season: 'Bediding dingin', sign: 'Malam terasa dingin & berkabut, air sungai mulai surut.' },
];

export const SHIO_ANIMALS = [
  'Tikus', 'Kerbau', 'Macan', 'Kelinci', 'Naga', 'Ular',
  'Kuda', 'Kambing', 'Monyet', 'Ayam', 'Anjing', 'Babi',
];

export interface HijriInfo {
  year: number;
  month: number; // 1-12
  monthName: string;
  monthShort: string;
  day: number;
  isSacredMonth: boolean;
  isSidangIsbat: boolean;
  events: string[];
  fastingTags: string[];
  isFastingProhibited: boolean;
  /** NU tanpa ikhbar bulan ini: tanggal perkiraan mengikuti Kemenag. */
  isEstimate: boolean;
  compactLabel: string; // e.g., "17"
}

export interface JavaneseInfo {
  year: number;
  sasi: number; // 1-12
  sasiName: string;
  day: number;
  pasaran: string;
  pasaranNeptu: number;
  hariName: string;
  hariNeptu: number;
  weton: string;
  neptuTotal: number;
  windu: string;
  wuku: string;
  wewaran: {
    sadwara: string;
    asthawara: string;
    sangawara: string;
  };
  pancasuda: {
    name: string;
    meaning: string;
  };
  pranataMangsa: {
    name: string;
    season: string;
    sign: string;
  };
  culturalNote: string;
}

export interface DaySummary {
  date: Date;
  dateKey: string;
  jd: number;
  hijri: HijriInfo;
  javanese: JavaneseInfo;
  compactCellLabel: string; // Single line WITHOUT "H" suffix, e.g., "17 Wage"
  shio: string;
  zodiac: string;
  isoWeek: number;
  dayOfYear: number;
  daysLeftInYear: number;
}

/** Integer Julian Day Number at noon UT for Gregorian date (y, m 1-12, d 1-31). */
export function toJulianDay(y: number, m: number, d: number): number {
  let yy = y;
  let mm = m;
  if (mm <= 2) {
    yy -= 1;
    mm += 12;
  }
  const A = Math.floor(yy / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524;
}

function hijriFromJdTabular(jd: number): { year: number; month: number; day: number } {
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const jj =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - jj) / 15) * Math.floor((17719 * jj) / 50) -
    Math.floor(jj / 16) * Math.floor((15238 * jj) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + jj - 30;
  return { year, month, day };
}

function methodDayShift(method: HijriMethod): number {
  switch (method) {
    case 'kemenag':
    case 'nu':
    case 'umm-al-qura':
      return 0;
    case 'khgt':
      return 1; // KHGT / Global astronomical criteria can begin ~1 day earlier
    case 'urfi':
      return 0;
    case 'aboge':
      return -1; // Traditional Aboge averages 1 day behind modern rukyat
    case 'asapon':
      return 0; // Traditional Asapon closely aligns with modern rukyat
  }
}

export function getHijriInfo(
  date: Date,
  method: HijriMethod = 'kemenag',
  manualOffset = 0,
  maghribRollover = false
): HijriInfo {
  const rollover = maghribRollover && date.getHours() >= 18 ? 1 : 0;
  const baseJd = toJulianDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
  let shift = methodDayShift(method) + manualOffset + rollover;

  // Basis Kemenag: jangkar Rajab–Sya'ban 1448 H per SKB 3 Menteri:
  // 1 Rajab 10 Des 2026, 1 Jan 2027 = 23 Rajab Jumat Pon, 1 Sya'ban
  // 9 Jan 2027, lalu 1 Ramadan 8 Feb 2027 dari basis tabular.
  const dateKey = formatDateKey(date);
  const inRajabAnchor = dateKey >= '2026-12-10' && dateKey <= '2027-02-07';
  if ((method === 'kemenag' || method === 'nu') && inRajabAnchor) {
    shift += 1;
  }

  let raw = hijriFromJdTabular(baseJd + shift);
  let isEstimate = false;
  if (method === 'nu') {
    // NU mengikuti ikhbar per bulan; tanpa ikhbar = perkiraan Kemenag.
    const ikhbarOffset = NU_IKHBAR_OFFSET_DAYS[`${raw.year}-${raw.month}`];
    if (ikhbarOffset === undefined) {
      isEstimate = true;
    } else if (ikhbarOffset !== 0) {
      raw = hijriFromJdTabular(baseJd + shift + ikhbarOffset);
    }
  } else if (method === 'umm-al-qura') {
    // Umm al-Qura resmi via Intl islamic-umalqura; fallback tabular bila
    // WebView lama tidak mendukungnya. 1 Jan 2027 = 23 Rajab 1448 H.
    try {
      const shiftedDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + manualOffset + rollover
      );
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(shiftedDate);
      const part = (type: string) =>
        Number(parts.find((x) => x.type === type)?.value.replace(/[^0-9]/g, ''));
      const [d, m, y] = [part('day'), part('month'), part('year')];
      if (d >= 1 && m >= 1 && m <= 12 && y > 0) raw = { year: y, month: m, day: d };
    } catch {
      // tetap tabular
    }
  }
  const isSacredMonth = [1, 7, 11, 12].includes(raw.month);
  const isSidangIsbat =
    (raw.month === 9 && raw.day === 1) ||
    (raw.month === 10 && raw.day === 1) ||
    (raw.month === 12 && raw.day === 10);

  const events: string[] = [];
  const fastingTags: string[] = [];
  let isFastingProhibited = false;

  // Automated Islamic events
  if (raw.month === 1 && raw.day === 1) events.push('Tahun Baru Hijriah');
  if (raw.month === 1 && raw.day === 9) {
    events.push("Tasu'a");
    fastingTags.push("Puasa Tasu'a");
  }
  if (raw.month === 1 && raw.day === 10) {
    events.push('Asyura');
    fastingTags.push('Puasa Asyura');
  }
  if (raw.month === 3 && raw.day === 12) events.push('Maulid Nabi Muhammad SAW');
  if (raw.month === 7 && raw.day === 27) events.push("Isra' Mi'raj");
  if (raw.month === 8 && raw.day === 15) events.push("Nisfu Sya'ban");
  if (raw.month === 9 && raw.day === 1) events.push('Awal Ramadan');
  if (raw.month === 9 && raw.day === 17) events.push("Nuzulul Qur'an");
  if (raw.month === 9 && raw.day >= 21) events.push('10 Malam Terakhir Ramadan');
  if (raw.month === 9) fastingTags.push('Puasa Ramadan');
  if (raw.month === 10 && raw.day === 1) {
    events.push('Idul Fitri');
    isFastingProhibited = true;
  }
  if (raw.month === 10 && raw.day >= 2 && raw.day <= 7) {
    fastingTags.push('Puasa Syawal (6 hari)');
  }
  if (raw.month === 12 && raw.day === 8) {
    events.push('Hari Tarwiyah');
    fastingTags.push('Puasa Tarwiyah');
  }
  if (raw.month === 12 && raw.day === 9) {
    events.push('Hari Arafah');
    fastingTags.push('Puasa Arafah');
  }
  if (raw.month === 12 && raw.day === 10) {
    events.push('Idul Adha');
    isFastingProhibited = true;
  }
  if (raw.month === 12 && raw.day >= 11 && raw.day <= 13) {
    events.push('Hari Tasyrik (Dilarang Puasa)');
    isFastingProhibited = true;
  }

  // Ayyamul Bidh (13-15 monthly, excluding Hari Tasyrik 13 Dzulhijjah)
  if (raw.day >= 13 && raw.day <= 15 && !isFastingProhibited && raw.month !== 9) {
    fastingTags.push('Ayyamul Bidh');
  }

  // Monday-Thursday sunnah fasting (when not prohibited / not Ramadan)
  const dow = date.getDay();
  if ((dow === 1 || dow === 4) && !isFastingProhibited && raw.month !== 9) {
    fastingTags.push(dow === 1 ? 'Puasa Senin' : 'Puasa Kamis');
  }

  const monthIdx = Math.max(0, Math.min(11, raw.month - 1));
  return {
    year: raw.year,
    month: raw.month,
    monthName: HIJRI_MONTHS[monthIdx],
    monthShort: HIJRI_MONTHS_SHORT[monthIdx],
    day: raw.day,
    isSacredMonth,
    isSidangIsbat,
    events,
    fastingTags,
    isFastingProhibited,
    isEstimate,
    compactLabel: String(raw.day),
  };
}

export function getPranataMangsa(date: Date): { name: string; season: string; sign: string } {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  for (const pm of PRANATA_MANGSA) {
    const start = pm.startMonth * 100 + pm.startDay;
    const end = pm.endMonth * 100 + pm.endDay;
    if (start <= end) {
      if (md >= start && md <= end) return { name: pm.name, season: pm.season, sign: pm.sign };
    } else {
      if (md >= start || md <= end) return { name: pm.name, season: pm.season, sign: pm.sign };
    }
  }
  return {
    name: PRANATA_MANGSA[0].name,
    season: PRANATA_MANGSA[0].season,
    sign: PRANATA_MANGSA[0].sign,
  };
}

export function getJavaneseInfo(date: Date, hijri: HijriInfo): JavaneseInfo {
  const jd = toJulianDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const dow = date.getDay();
  // Verified anchor: 1945-08-17 (JD 2431685) = Jumat Legi (2431685 % 5 === 0)
  const pasIdx = ((jd % 5) + 5) % 5;
  const pasaran = PASARAN_NAMES[pasIdx];
  const pasaranNeptu = PASARAN_NEPTU[pasIdx];
  const hariName = HARI_NAMES_ID[dow];
  const hariNeptu = HARI_NEPTU[dow];
  const neptuTotal = hariNeptu + pasaranNeptu;

  // Javanese year = Hijri year + 512 (Sultan Agung Saka lunar epoch)
  const javaYear = hijri.year + 512;
  const winduIdx = ((javaYear - 1955) % 8 + 8) % 8; // 1955 AJ = Alip (1 Muh 1443 / 2021)
  const windu = WINDU_NAMES[winduIdx];

  // Pawukon 210-day cycle anchored to Galungan 2025-04-23 (Wuku 10 Galungan, day 3 => 73)
  const pawukonDay = ((jd - 146) % 210 + 210) % 210;
  const wukuIdx = Math.floor(pawukonDay / 7);
  const wuku = WUKU_NAMES[wukuIdx];

  // Wewaran cycles
  const sadwara = SADWARA_NAMES[((jd % 6) + 6) % 6];
  const asthawara = ASTHAWARA_NAMES[((jd % 8) + 8) % 8];
  const sangawara = SANGAWARA_NAMES[((jd % 9) + 9) % 9];

  // Pancasuda (Neptu Weton mod 7)
  const pancasuda = PANCASUDA_TABLE[(neptuTotal - 1) % 7];

  const sasiIdx = Math.max(0, Math.min(11, hijri.month - 1));
  return {
    year: javaYear,
    sasi: hijri.month,
    sasiName: SASI_NAMES[sasiIdx],
    day: hijri.day,
    pasaran,
    pasaranNeptu,
    hariName,
    hariNeptu,
    weton: `${hariName} ${pasaran}`,
    neptuTotal,
    windu,
    wuku,
    wewaran: { sadwara, asthawara, sangawara },
    pancasuda,
    pranataMangsa: getPranataMangsa(date),
    culturalNote: SASI_CULTURAL_NOTES[hijri.month] ?? '',
  };
}

export function getShio(date: Date): string {
  // Approximate Chinese New Year boundary (Feb 6 for 2027, Feb 17 for 2026)
  const y = date.getFullYear();
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  let cnyMd = 204;
  if (y === 2026) cnyMd = 217;
  if (y === 2027) cnyMd = 206;
  if (y === 2028) cnyMd = 126;
  const effYear = md < cnyMd ? y - 1 : y;
  return SHIO_ANIMALS[((effYear - 4) % 12 + 12) % 12];
}

export function getWesternZodiac(date: Date): string {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  if (md >= 120 && md <= 218) return 'Aquarius';
  if (md >= 219 && md <= 320) return 'Pisces';
  if (md >= 321 && md <= 419) return 'Aries';
  if (md >= 420 && md <= 520) return 'Taurus';
  if (md >= 521 && md <= 620) return 'Gemini';
  if (md >= 621 && md <= 722) return 'Cancer';
  if (md >= 723 && md <= 822) return 'Leo';
  if (md >= 823 && md <= 922) return 'Virgo';
  if (md >= 923 && md <= 1022) return 'Libra';
  if (md >= 1023 && md <= 1121) return 'Scorpio';
  if (md >= 1122 && md <= 1221) return 'Sagitarius';
  return 'Capricorn';
}

export function getIsoWeek(date: Date): number {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function getDayOfYear(date: Date): { dayOfYear: number; daysLeft: number } {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);
  const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const total = isLeap(date.getFullYear()) ? 366 : 365;
  return { dayOfYear, daysLeft: total - dayOfYear };
}

export function getDaySummary(
  date: Date,
  method: HijriMethod = 'kemenag',
  manualOffset = 0,
  maghribRollover = false
): DaySummary {
  const hijri = getHijriInfo(date, method, manualOffset, maghribRollover);
  const javanese = getJavaneseInfo(date, hijri);
  const { dayOfYear, daysLeft } = getDayOfYear(date);
  return {
    date,
    dateKey: formatDateKey(date),
    jd: toJulianDay(date.getFullYear(), date.getMonth() + 1, date.getDate()),
    hijri,
    javanese,
    // Locked rule: single crisp line WITHOUT "H" suffix (e.g., "17 Wage")
    compactCellLabel: `${hijri.day} ${javanese.pasaran}`,
    shio: getShio(date),
    zodiac: getWesternZodiac(date),
    isoWeek: getIsoWeek(date),
    dayOfYear,
    daysLeftInYear: daysLeft,
  };
}

/** Date Calculator helpers */
export function diffDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function addDays(d: Date, delta: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

export function countWorkingDays(
  start: Date,
  end: Date,
  excludeSaturday: boolean,
  excludeSunday: boolean,
  excludeHolidays: boolean,
  excludeCuti: boolean
): { totalCalendarDays: number; workingDays: number; excludedDays: number } {
  const a = start <= end ? start : end;
  const b = start <= end ? end : start;
  let total = 0;
  let working = 0;
  const cur = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  while (cur <= b) {
    total++;
    const dow = cur.getDay();
    const key = formatDateKey(cur);
    const items = HOLIDAY_MAP.get(key) ?? [];
    const isNat = items.some((x) => x.type === 'national');
    const isCuti = items.some((x) => x.type === 'cuti');
    const skip =
      (excludeSaturday && dow === 6) ||
      (excludeSunday && dow === 0) ||
      (excludeHolidays && isNat) ||
      (excludeCuti && isCuti);
    if (!skip) working++;
    cur.setDate(cur.getDate() + 1);
  }
  return { totalCalendarDays: total, workingDays: working, excludedDays: total - working };
}

export interface SelamatanMilestone {
  label: string;
  offsetDays: number;
  date: Date;
  weton: string;
  hijriText: string;
}

export function calculateSelamatan(baseDate: Date, method: HijriMethod = 'kemenag'): SelamatanMilestone[] {
  const milestones: { label: string; days: number }[] = [
    { label: 'Geblag (Hari ke-1)', days: 0 },
    { label: 'Nelung Dina (3 Hari)', days: 2 },
    { label: 'Mitung Dina (7 Hari)', days: 6 },
    { label: 'Matang Puluh Dina (40 Hari)', days: 39 },
    { label: 'Nyatus Dina (100 Hari)', days: 99 },
    { label: 'Pendhak Pisan (1 Tahun Jawa)', days: 353 },
    { label: 'Pendhak Pindo (2 Tahun Jawa)', days: 707 },
    { label: 'Nyewu Dina (1000 Hari)', days: 999 },
  ];
  return milestones.map((m) => {
    const dt = addDays(baseDate, m.days);
    const summary = getDaySummary(dt, method);
    return {
      label: m.label,
      offsetDays: m.days + 1,
      date: dt,
      weton: summary.javanese.weton,
      hijriText: `${summary.hijri.day} ${summary.hijri.monthName} ${summary.hijri.year}`,
    };
  });
}
