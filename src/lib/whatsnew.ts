/**
 * "Apa yang Baru": daftar perubahan per versi dalam bahasa pengguna.
 * Rilis berikutnya cukup tambah entri versi baru di paling atas.
 */
export interface WhatsNewEntry {
  version: string;
  items: string[];
}

export const WHATS_NEW: WhatsNewEntry[] = [
  {
    version: '0.2.6-beta',
    items: [
      'Kalibrasi proporsi keempat widget solid agar selaras dengan pratinjau: tipografi & pill atas widget 1×1 lebih besar dan seimbang.',
      'Widget 3×1 Libur Nasional kini lebih rapat dan selalu menampilkan libur nasional berikutnya lintas bulan di footer.',
      'Widget 4×2 Split 70:30 otomatis merentangkan panel kanan secara penuh saat Cuti Bersama kosong, serta grid kiri mengikuti tinggi widget.',
      'Widget 4×3 Kalender Penuh menghilangkan celah kosong kiri-kanan dengan tinggi sel dinamis mengikuti ukuran widget.',
    ],
  },
  {
    version: '0.2.5-beta',
    items: [
      'Seluruh 4 widget beranda kini menggunakan latar belakang 100% solid (tanpa transparansi dan tanpa garis tepi) dengan kontras tajam di Mode Terang maupun Mode Gelap.',
      'Widget Ikon 1×1 dirombak: sudut membulat bersih tanpa pita atas yang terpotong, pill hari dan bulan, angka tanggal lebih besar di tengah, serta motif khas di dalam ruang aman.',
      'Widget 3×1 kini fokus menampilkan Libur Nasional terdekat dengan lencana tanggal merah solid, hitung mundur H-X, dan footer informasi libur berikutnya.',
      'Widget baru 4×2 Split 70:30 menggabungkan kalender bulanan ringkas (dengan pita tanggal berjalan) dan 4 panel cepat: Libur Nasional, Cuti Bersama, Event Terdekat, serta Catatan Islam.',
    ],
  },
  {
    version: '0.2.4-beta',
    items: [
      'Sinkronisasi otomatis 1 ketuk dari menu samping tanpa daftar panjang akun/email — dan tampilan Sinkronkan kini jauh lebih ringkas.',
      'Header Sampah, Kelola Kalender, dan Sinkronkan memakai tombol menu bulat konsisten dengan bayangan lembut sesuai header utama.',
      'Menu samping dipoles lebih membulat dan bersih tanpa panah kanan, tombol Kelola kalender sejajar dengan tombol +, dan ikon Pengaturan muncul halus saat ditarik ke bawah.',
      'Editor acara memakai ikon vektor seragam pengganti emoji kaku, bayangan kapsul warna tidak lagi terpotong, dan ikon kilau lama diganti seluruhnya.',
      'Teks notifikasi (toast) kini presisi di tengah, pemilih tahun lebih membulat halus, tombol + Tambah Pengingat lebih flat-modern, dan header Tahun lebih ringkas tanpa angka ganda.',
    ],
  },
  {
    version: '0.2.3-beta',
    items: [
      'Menu Tahun kini menampilkan Shio tahunan, pemilih tahun ala Samsung (4×3) dalam bottom sheet, dan geser kiri-kanan untuk berpindah tahun.',
      'Menu Jadwal menampilkan seluruh agenda 1 tahun penuh (Libur Nasional, Cuti Bersama, Catatan Islam, dan acara kamu) lengkap dengan pill tanggal melayang dinamis saat scroll.',
      'Tampilan Minggu dan Hari dipoles: sudut aktif square-circle, fade lembut atas-bawah, teks jam lebih terbaca tanpa terpotong di tengah kata, serta kartu header Hari dengan Shio & Neptu.',
      'Filter Hari Libur kini satu baris geser horizontal dengan tombol panah otomatis sembunyi dan fade tepi halus.',
      'Perbaikan kebocoran sudut putih pada ikon aplikasi di Recent Apps Android dengan latar penuh opak sesuai tema aktif.',
    ],
  },
  {
    version: '0.2.2-beta',
    items: [
      'Pratinjau resmi untuk ketiga widget (Ikon 1×1, Hitung Mundur 3×1, dan Kalender Bulanan) di pemilih widget Android.',
      'Desain resmi widget baru seragam tanpa garis tepi: sudut square-circle rapi, pita timeline tanggal berjalan, dan kontras tajam Mode Gelap.',
      'Kalender Bulanan otomatis menyesuaikan ukuran (3×2 Ringkas, 4×3 Penuh, 4×4 Lebar) lengkap dengan tombol +, Event Terdekat, dan Catatan Islam.',
      'Render widget di luar thread utama dengan cache gambar ringan, debounce halus, serta pembaruan otomatis saat ganti hari atau tema.',
    ],
  },
  {
    version: '0.2.1-beta',
    items: [
      'Tempel & Isi Otomatis jadwal dari teks bebas (Indonesia & Inggris) tanpa izin baca notifikasi.',
      '24 stiker vektor ringan (4 kategori) yang tampil halus di tanggal, mode melar, agenda, dan detail acara.',
      'Tautan rapat kustom: Google Meet, Zoom, Jitsi otomatis, atau tautan HTTPS lain dengan tombol Gabung Rapat.',
      'Undangan peserta berbasis chip dinamis, dukungan Contact Picker, riwayat peserta, dan tombol Bagikan Undangan.',
      'Pesan gagal yang lebih jelas saat izin kalender ditolak atau lampiran tidak tersedia di perangkat.',
    ],
  },
  {
    version: '0.2.0-beta',
    items: [
      'Mode melar kalender kini langsung mengikuti jari 1:1 sejak sentuhan pertama tanpa loncat dan tanpa overlap tanggal.',
      'Menu samping tampil solid tanpa bayangan transparan/ghosting dengan 1× swipe buka & tutup yang jauh lebih ringan.',
      'Animasi dioptimalkan untuk layar 60Hz & 120Hz tanpa lag, dengan akselerasi perangkat keras penuh.',
      'Kedipan layar terang sesaat saat membuka aplikasi dalam Mode Gelap kini dihilangkan.',
    ],
  },
  {
    version: '0.1.10-beta',
    items: [
      'Swipe kanan dari tepi kiri untuk membuka menu samping kini jauh lebih responsif dan tidak bentrok dengan scroll atau kalender.',
      'Swipe kiri menutup menu samping tidak lagi memantul nyangkut terbuka dan mengikuti jari lebih mulus.',
      'Geser naik-turun kalender bulanan ke mode seminggu dan balik ke bulan penuh kini bebas lag dan bebas reflow.',
      'Transisi tarik atas dan bawah kini mulus tanpa scroll dobel atau overscroll yang memutus gestur.',
    ],
  },
  {
    version: '0.1.9-beta',
    items: [
      'Ikon utama aplikasi kini menggabungkan tanggal hari ini (1–31) dan 14 warna tema aktif secara otomatis.',
      'Menu samping tampil lebih rapi dalam kartu lembut tanpa garis pemisah, dengan gestur swipe tepi kiri yang lebih responsif.',
      'Halaman Tentang Tanggalan baru menampilkan status versi, catatan pembaruan terbaru, dan ringkasan fitur utama.',
      'Posisi notifikasi Toast lebih dekat ke footer agar lebih nyaman terlihat di layar.',
      'Geser naik-turun kalender ke mode seminggu kini jauh lebih mulus dengan animasi GPU ringan.',
    ],
  },
  {
    version: '0.1.8-beta',
    items: [
      'Scroll Setelan kini mulus penuh dari atas sampai bawah dengan satu header bersih.',
      'Ikon utama selalu menampilkan tanggal hari ini secara otomatis (1–31).',
      'Widget baru Ikon 1×1 di layar utama yang ikut berganti warna mengikuti tema aktif.',
      'Notifikasi Toast tampil lebih ramping tepat di atas menu bawah dengan pesan singkat.',
      'Progres unduhan pembaruan otomatis dipindah ke bilah notifikasi Android tanpa menutup layar.',
    ],
  },
  {
    version: '0.1.7-beta',
    items: [
      'Kartu visual Mode Layar (Terang, Gelap, Sistem) tanpa border dan tanpa checklist.',
      'Sub-halaman Bahasa berisi 12 bahasa Indonesia, Internasional, dan Daerah Nusantara.',
      'Wilayah hari libur dan cuaca lokal GPS kini berjalan otomatis tanpa input manual.',
      'Pratinjau hidup Rasio Layar Lebar (50:50, 70:30, 90:10) saat berpindah ukuran.',
      'Animasi accordion lebih mulus, ikon chevron membulat, dan scroll tanpa scrollbar.',
    ],
  },
  {
    version: '0.1.6-beta',
    items: [
      'Widget Beranda & Layar Kunci kini aktif di APK: Kalender harian dan Hitung Mundur H-X.',
      'Slider transparansi latar widget tersinkron langsung ke layar utama.',
      'Ikon launcher otomatis sinkron dengan 14 warna tema atau tanggal harian.',
      'Setelan ditata ulang menjadi 5 kartu bersih dengan pratinjau langsung.',
    ],
  },
  {
    version: '0.1.5-beta',
    items: [
      'Sinkronkan sekarang berfungsi: acara kalender perangkat (termasuk Google di HP) masuk dua arah tanpa duplikat.',
      'Data acara kini tersimpan di database SQLite aman dengan cadangan dan pemulihan otomatis.',
      'Detail acara lengkap: ubah/hapus kejadian ini saja atau seluruh seri, lampiran bisa dibuka, undangan .ics bisa dikirim.',
      'Cuaca opsional Open-Meteo, mati bawaan dan hanya aktif bila kamu menyalakannya.',
      'Tanggal Hijriah dipisah: Kemenag bawaan, NU berbasis ikhbar, dan Umm al-Qura.',
    ],
  },
  {
    version: '0.1.4-beta',
    items: [
      'Timeline agenda lebih bersih tanpa duplikat libur.',
      'Editor acara baru dengan kapsul warna tanpa checklist.',
      'Menu samping jauh lebih mulus dan tidak pernah macet.',
      'Mode gelap lebih tajam dan terbaca di semua tema.',
      'Fade header dan footer 3 tahap terasa lebih halus.',
    ],
  },
  {
    version: '0.1.3-beta',
    items: [
      'Penanda tanggal normal tampil motif stripe dan titik khas logo.',
      'Ikon launcher dinamis lebih proporsional dan aman di Recent Apps.',
      'Editor acara tampil rapi di bawah status bar Android.',
      'Warna dan kartu editor kini serasi dengan tema aktif.',
    ],
  },
  {
    version: '0.1.2-beta',
    items: [
      'Swipe vertikal mulus di seluruh agenda, libur, dan catatan.',
      'Geser antar bulan jauh lebih ringan tanpa lag.',
      'Tanggal hari ini pakai pill tonal lembut tanpa border.',
      'Popup Apa yang Baru lebih ringkas dengan tombol selalu terlihat.',
      'Ikon Cari header lebih ramping selaras ikon menu.',
      'Batas bawah halaman lega, tidak tertutup tombol Tambah acara.',
    ],
  },
  {
    version: '0.1.1-beta',
    items: [
      'Titik warna horizontal dan Pasaran Jawa tampil lebih jelas.',
      'Acara saat kalender melar jadi pill satu baris rapi.',
      'Swipe atas/bawah aktif menyeluruh tanpa garis penanda.',
      'Swipe kanan buka menu samping makin mulus dan aman.',
      'Ikon menu Staggered Lines dan header pill lebih presisi.',
    ],
  },
  {
    version: '0.1.0-beta',
    items: [
      'Tampilan Bulan makin rapi ala Samsung Calendar: penanda acara normal tampil sebagai bar horizontal tipis (maks 3 tumpuk), dan saat ditarik melar menjadi pill persegi panjang membulat yang tajam tanpa teks gepeng.',
      'Editor acara lebih lega: menu bawah beserta tombol +/× disembunyikan penuh saat editor terbuka agar tidak menutupi form maupun tombol Simpan, dengan tinggi baris dan tombol lebih proporsional.',
      'Tampilan Tahun di HP kini menampilkan seluruh 12 bulan (3×4) dalam satu layar.',
      'Skala header, agenda, kartu acara, dan menu samping lebih ramping dengan bayangan lembut dua lapis (Good Shadow) tetap tanpa garis tepi keras.',
      'Pembaruan ikon tanggal harian otomatis ikut aktif segera setelah aplikasi diperbarui, dan gestur kembali prediktif Android diaktifkan.',
    ],
  },
  {
    version: '0.0.9-alpha',
    items: [
      'Animasi kalender jauh lebih dinamis: tarik kalender ke bawah, cell melar elastis dan pill acara per hari muncul makin jelas — lepasnya melar menetap, tarik ke atas untuk kembali normal.',
      'Tarik agenda ke atas grid menciut ke seminggu dengan spring halus, geser kalender ganti bulan mengikuti jari, menu samping swipe dari tepi kiri.',
      'Menu bawah baru: pill tambah cepat membuka pilihan jam/lokasi/pengingat, tombol + lingkaran berputar saat editor terbuka.',
      'Editor acara baru: judul + emoji + warna, Semua hari, tanggal dan jam mulai-selesai, lokasi, kalender, pengingat 10 menit sebelumnya, ulangi, catatan, konferensi video, lampiran, undangan, dan zona waktu — semua tersimpan.',
      'Acara bisa multi-hari, berulang tiap hari, dan punya warna sendiri.',
    ],
  },
  {
    version: '0.0.8-alpha',
    items: [
      'Sampah sekarang nyata: acara yang dihapus singgah 30 hari, bisa dipulihkan ke tanggal semula, dihapus permanen, atau dikosongkan — lengkap dengan mode Edit pilih banyak.',
      'Kelola kalender nyata: buat kalender baru, ubah nama dan warna, tampil/sembunyi, hapus dengan pilihan acara pindah ke Pribadi atau ikut masuk Sampah, dan atur kalender bawaan acara baru.',
      'Menu samping sinkron dengan kalender kamu, termasuk jumlah peristiwa di Sampah.',
      'Geser kanan dari tepi kiri membuka menu samping diperbaiki untuk HP: area tangkap lebih lebar dan tidak lagi kalah gesture sistem.',
    ],
  },
  {
    version: '0.0.7-alpha',
    items: [
      'Pengingat sekarang benar-benar bunyi: pilih tepat waktu, 5/10/15/30 menit, 1 jam, 1 hari, atau khusus — bisa lebih dari satu dalam satu acara.',
      'Notifikasi pengingat punya tombol Selesai, Tunda 10 mnt, dan Buka, tetap bekerja saat aplikasi tertutup dan tanpa internet.',
      'Setelan baru: izin notifikasi & alarm tepat waktu dengan status jelas, bunyi, getar, ringkasan pagi jam 06.00, dan pengingat bawaan acara baru.',
      'Setelan dirapikan total: pratinjau kalender mini, kartu grup membulat tanpa garis pembatas dan tanpa border.',
      'Geser dari tepi kiri membuka menu samping sekarang jauh lebih mudah dan mengikuti jari.',
      'Pembaruan otomatis diperbaiki: aplikasi mengecek rilis baru setiap dibuka dan mengunduhnya sendiri, tanpa tombol.',
      'Ukuran elemen diperkecil proporsional agar tidak kelihatan besar-besar, judul tidak terpotong, dan ikon status bar terbaca jelas.',
      'Fader bawah tidak lagi bocor menembus menu samping; semua tampilan lebih rapih, smooth, dan tanpa lag.',
      'Riwayat perubahan tiap versi sekarang bisa dibaca di Setelan.',
    ],
  },
  {
    version: '0.0.6-alpha',
    items: [
      'Bayangan kartu, tombol, dan menu sekarang Good Shadow: dua lapis lembut berwarna mengikuti tema, tampilan terasa lebih hidup dan menarik di mode terang maupun gelap.',
    ],
  },
  {
    version: '0.0.5-alpha',
    items: [
      'Tampilan baru Minggu, Hari, Jadwal, dan Pengingat dari menu samping — acara asli kamu, lengkap dengan garis jam sekarang.',
      'Pengingat bisa ditandai selesai dengan ketuk lingkaran, dan tetap tersimpan.',
      'Tarik agenda di tampilan Bulan jauh lebih halus mengikuti jari, dengan fader lembut di tepinya.',
      'Tombol Back sekarang mundur satu tahap (tutup menu/editor, kembali tampilan sebelumnya), tidak langsung keluar aplikasi.',
      'Geser dari tepi kiri layar untuk membuka menu samping mengikuti jari.',
      'Setelan dan menu samping dirapikan: tanpa garis-garis, terang/gelap mengikuti tema.',
      'Semua tampilan baru smooth, tanpa border, dan enak disentuh.',
    ],
  },
  {
    version: '0.0.4-alpha',
    items: [
      'Gaya kartu baru: kalender putih membulat di latar lavender, agenda bisa ditarik ke atas sampai kalender menyusut jadi satu minggu.',
      'Editor acara baru dengan strip minggu, jam mulai/selesai, lokasi, pengingat, dan catatan.',
      'Tanda tangan aplikasi permanen dan pembaruan otomatis tanpa tombol mulai versi ini.',
    ],
  },
];

const SEEN_KEY = 'tanggalan_whatsnew_seen';

/**
 * Tentukan popup yang perlu tampil sekali per versi.
 * - Sudah pernah lihat versi ini: tidak tampil.
 * - Install pertama (belum ada data lama): tidak tampil, langsung tandai terlihat.
 * - Update dari versi sebelumnya: tampil sekali.
 */
export function pendingWhatsNew(
  currentVersion: string,
  isReturningUser: boolean,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage
): WhatsNewEntry | null {
  const entry = WHATS_NEW.find((e) => e.version === currentVersion) ?? null;
  if (!entry) return null;
  let seen: string | null = null;
  try {
    seen = storage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
  if (seen === currentVersion) return null;
  if (!isReturningUser && seen === null) {
    markWhatsNewSeen(currentVersion, storage);
    return null;
  }
  return entry;
}

export function markWhatsNewSeen(
  version: string,
  storage: Pick<Storage, 'setItem'> = window.localStorage
): void {
  try {
    storage.setItem(SEEN_KEY, version);
  } catch {
    // Abaikan: popup boleh tampil lagi daripada aplikasi error.
  }
}
