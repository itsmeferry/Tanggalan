# Changelog

All notable changes to **Tanggalan (`com.tanggalan.fsw`)** will be documented in this file.

## [0.2.6-beta] - 2027-01-02

- **`versionName`:** `0.2.6-beta` | **`versionCode`:** `29` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Kalibrasi `#1` Widget `1×1` Harian (`TGL-085`)**: Memperbesar pill atas `SAB · JAN` (`94f`, `pillHalfW` `310..390`, `y=102..226`, radius `62f`) agar mengisi ~75% lebar tile, merapatkan angka hero (`numCenterY = 500f`), memperbesar sublabel (`84f` di `768f`), dan menjaga motif `▬ ● ●` di `y=836..890f`.
- **Kalibrasi `#2` Widget `3×1` Libur Nasional & Footer Lintas Bulan (`TGL-086`)**: Menurunkan `maxResizeHeight` ke `96dp`, merapatkan padding vertikal `widget_countdown.xml`, memperbesar badge merah (`48dp × 48dp`), judul, dan footer strip. Menambahkan fallback offline lintas bulan SKB 3 Menteri 2027 pada `WidgetPrefs.resolveFollowingHoliday()` (dan `resolveNextHoliday()`) sehingga footer selalu menampilkan libur nasional berikutnya lintas bulan (`Berikutnya: Imlek 2578 (6 Feb)` · `2027 · ID`) tanpa jatuh ke fallback teks kalender generik.
- **Kalibrasi `#3` Widget `4×2` Split `70:30` (`TGL-087`)**: Menghapus `android:weightSum="4"` hardcoded pada `widget_split_pills_col` di `widget_split_calendar.xml` dan `widget_split_calendar_flipped.xml` agar 3 pill otomatis membagi rata 100% tinggi kanan saat Cuti Bersama disembunyikan (`View.GONE`). Menghitung `cellH` grid kiri secara dinamis dari `AppWidgetOptions` (`padX = 2f`, `gap = 6f`, fallback `cellW * 0.78f`, rasio masuk `cacheKey`) serta memperbesar header bulan menjadi `12.5sp`.
- **Kalibrasi `#4` Widget `4×3` Kalender Penuh (`TGL-088`)**: Mengecilkan `padX = 2f` dan `gap = 7f` pada `MonthlyCalendarWidgetReceiver.java` serta menghitung `cellH` dinamis dari tinggi real area grid (`OPTION_APPWIDGET_MAX_HEIGHT` dikurangi header/banner/footer/padding, batas aman `0.66f..0.92f`, fallback `0.78f`, rasio masuk `cacheKey`) untuk menghilangkan celah kosong kiri-kanan akibat `scaleType="fitCenter"`.

## [0.2.5-beta] - 2027-01-02

- **`versionName`:** `0.2.5-beta` | **`versionCode`:** `28` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Widget Baru `4×2` Split `70:30` (`TGL-084`)**: Menambahkan `SplitCalendarWidgetReceiver`, `xml/split_calendar_widget_info.xml` (`250×118dp` min, rasio `2.12:1`), `layout/widget_split_calendar.xml`, varian opsional terbalik `layout/widget_split_calendar_flipped.xml` (`30:70` via `WidgetPrefs.isSplitFlipped`), pratinjau `widget_preview_split_calendar.xml` & PNG fallback `drawable-nodpi/widget_preview_split_calendar.png`. Sisi 70% memuat judul bulan, subjudul Jawa/Hijriah, pill `Hari ini`, tombol cepat `+`, dan grid ringkas 5 baris (pita timeline solid + label pasaran 1 huruf `24·W`); sisi 30% memuat 4 panel solid/tonal (`Libur Nasional`, `Cuti Bersama` auto-sembunyi bila kosong, `Event Terdekat` solid `pal.primary`, `Catatan Islam` tonal).

### Changed
- **Latar Belakang 100% Solid Seluruh 4 Widget (`TGL-081`)**: Memperbarui `TanggalanWidgetSpec.java` (+ mirror `TanggalanWidgetSpec.kt`), `widget_bg_rounded.xml`, 11 drawable solid baru, dan keempat receiver agar memakai permukaan **100% solid (`alpha = 255`, tanpa transparansi dan tanpa `<stroke>`)** dengan pencampuran sRGB opak (`blendOpaque`) untuk sel luar bulan, pita timeline, pill libur/cuti/catatan, serta kontras tinggi Mode Gelap (`#FFFFFF`, `#CBD5E1`, `primaryInkDark`) pada seluruh 14 palet (`00`–`13`).
- **Overhaul Widget `1×1` Harian (`TGL-082`)**: Menghapus pita aksen lurus bagian atas pada `DateIconWidgetReceiver.java` yang memotong sudut membulat. Kini merender pill atas (`SAB · JAN`), angka tanggal hero (~46% tinggi, presisi tengah via `FontMetrics`), subjudul `24 RJB · WAGE`, dan motif khas `▬ ● ●` di dalam padding aman, plus pembaruan `date_icon_widget_info.xml`, `widget_preview_date_icon.xml`, dan PNG pratinjau.
- **Overhaul Widget `3×1` Libur Nasional (`TGL-083`)**: Merombak `CountdownWidgetReceiver.java` dan `widget_countdown.xml` menjadi widget **Libur Nasional terdekat** dengan lencana tanggal merah solid (`05` / `JAN`), kicker merah (`LIBUR NASIONAL · 27 RAJAB`), judul & subjudul Weton/tanggal, pill `H-X` merah lembut solid, serta footer strip tonal (`Berikutnya: ...` dan `2027 · ID`) yang disinkronkan langsung dari `NativeWidgetSyncPayload` (`followingHolidayTitle`, `followingHolidayDate`, `region`).
- **CI & Manifest (`build-apk.yml`)**: Mendaftarkan receiver widget ke-4 `.widgets.SplitCalendarWidgetReceiver` beserta validasi seluruh resource solid, layout, preview PNG, dan provider XML.

## [0.2.4-beta] - 2027-01-02

- **`versionName`:** `0.2.4-beta` | **`versionCode`:** `27` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Header Sampah/Subpage & Sinkronisasi Otomatis 1 Ketuk (`TGL-074`, `TGL-005`)**: Menyeragamkan tombol menu `StaggeredMenuIcon` pada header `Sampah`, `Kelola kalender`, dan `Sinkronkan` menjadi tombol bulat tonal (`40×40`, borderless + Good Shadow) selaras dengan topbar utama serta pill `Edit` yang rapi. Menjadikan baris **`Sinkronkan sekarang`** di `AppDrawer` langsung menjalankan sinkronisasi otomatis 2 arah ke seluruh kalender perangkat dengan ikon `RefreshCw` berputar dan toast ringkas. Menyederhanakan `DeviceSyncView` menjadi 1 kartu status + saklar `Sinkron otomatis saat buka app` + tombol `Sinkronkan sekarang` + kartu cadangan `.ics`, tanpa daftar panjang email/akun.
- **Poles App Drawer Lembut, Sejajar & Gear Auto-Hide (`TGL-075`)**: Melembutkan sudut `.t-drawer-card` (`25px`), menghapus seluruh panah `ChevronRight` dari baris menu, mensejajarkan tombol footer `Kelola kalender` (`52px`, inset bawah `16px + safe-area`) secara presisi 1:1 dengan FAB `+` utama, dan menyembunyikan ikon roda gigi Pengaturan secara default yang muncul mulus saat daftar ditarik ke bawah di posisi paling atas.
- **Ikon Vektor Seragam, Hapus `Sparkles` & Perbaikan Bayangan Warna (`TGL-076`)**: Menghapus seluruh impor dan penggunaan ikon `Sparkles` (`BottomQuickBar` & `QuickAddModal`, diganti `Sticker`/`CalendarPlus`). Mengganti array `EMOJI_ACCENTS` OS kaku dengan komponen `EventAccentIcon` berbasis ikon vektor `lucide-react` seragam (dengan kompatibilitas mundur penuh untuk emoji lama dan tanpa membocorkan token `icon:*` pada ekspor `.ics`/undangan/pencarian). Memperbaiki bayangan terpotong pada `.t-color-capsules` dengan padding lega dan bayangan dinamis berwarna sesuai kapsul aktif (`--dot-color`).
- **Toast Presisi Tengah (`TGL-077`)**: Mengatur `.t-toast` dengan `inline-flex`, `align-items: center`, `justify-content: center`, `min-height: 40px`, dan `line-height: 1`.
- **Year Picker Membulat Halus (`TGL-078`)**: Meningkatkan radius `.t-yp-sheet` menjadi `32px` dan sel tahun `.t-yp-cell` menjadi `22px` dengan margin tepi mengambang.
- **Tombol `+ Tambah Pengingat` Flat-Expressive (`TGL-079`)**: Mengganti bayangan 3D biru tebal pada `.t-reminder-add` dengan warna flat `var(--t-primary)` + `var(--t-shadow-pill)` dan `active:scale-96`.
- **Header Tahun Ringkas Tanpa Duplikat (`TGL-080`)**: Menghapus kartu header tahun ganda dan panah `<` `>` pada `YearOverviewView`. Kini hanya tampil 1 pill tahun interaktif di topbar (membuka bottom sheet pemilih tahun), diikuti tepat di bawahnya baris ringkas 2 pill tonal (`Shio {shio}` dan `{region} · {label}`).

## [0.2.3-beta] - 2027-01-02

- **`versionName`:** `0.2.3-beta` | **`versionCode`:** `26` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Menu Tahun + Shio + Year Picker Bottom Sheet (`TGL-069`)**: Menampilkan Shio tahun aktif (`getShio(new Date(year, 6, 1))`) di samping angka tahun besar, mengganti pill hardcoded `2027` menjadi dinamis `{year}`, menambahkan pemilih tahun ala Samsung Calendar dalam bottom sheet 4×3 (±12 tahun `<` `>`, borderless + Good Shadow, slide-up GPU tanpa blur), serta gesture swipe kiri/kanan pada grid 12 bulan dengan transisi cepat `translate3d` (`200ms`).
- **Menu Jadwal 1 Tahun Penuh & Floating Date Pill (`TGL-070`)**: Menambahkan `buildYearSchedule()` & `getIslamicNotesForDate()` di `src/lib/views.ts` (tetap menjaga kompatibilitas `groupSchedule()`) untuk menyatukan acara/pengingat/catatan pengguna (termasuk berulang), Libur Nasional (merah lembut), Cuti Bersama (kuning/amber lembut), dan Catatan Penting Islam (tonal tema + titik hijau) sepanjang `1 Jan – 31 Des`, kontrol lompat tahun di atas/bawah, serta pill tanggal melayang dinamis (*sticky*, tanpa blur) yang diperbarui via `requestAnimationFrame` tanpa spam re-render React.

### Changed
- **Poles Menu Minggu & Hari (`TGL-071`)**: Strip pekan borderless dengan sudut aktif *square-circle*, chip acara seharian satu baris geser horizontal tanpa scrollbar, perbaikan wrapping blok jam (`overflow-wrap: break-word`, `-webkit-line-clamp: 2`, tanpa pemotongan tengah kata), 3-stop edge fade atas/bawah garis waktu, serta kartu header Hari tonal borderless lengkap dengan Shio/Neptu dan tombol navigasi proporsional.
- **Filter Horizontal Menu Libur (`TGL-072`)**: Mengubah baris pill filter Libur menjadi satu baris `flex-nowrap overflow-x-auto` tanpa scrollbar, tombol bulat `<` `>` yang otomatis sembunyi di ujung scroll atau saat semua pill muat, dan 3-stop edge fade kiri/kanan tanpa blur.

### Fixed
- **Kebocoran Sudut Putih Ikon Recent Apps (`TGL-073`)**: Mengubah seluruh 10 PNG `mipmap-*/ic_launcher*.png` & `ic_launcher_round.png` menjadi latar penuh opak `#F2FBFB` (`alpha=255` di keempat sudut), menormalisasi hex `ic_palette_bg_{code}` di `scripts/generate-daily-palette-icons.py` menjadi `#RRGGBB` opak, dan menambahkan `DynamicDateIconManager.applyTaskDescription(Activity)` dengan bitmap persegi full-bleed opak sesuai palet + tanggal aktif.

## [0.2.2-beta] - 2027-01-02

- **`versionName`:** `0.2.2-beta` | **`versionCode`:** `25` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Pratinjau Resmi Pemilih Widget (`TGL-065`)**: Menambahkan `android:previewLayout` (API 31+) dan `android:previewImage` PNG fallback (`drawable-nodpi/`, API <= 30) untuk ketiga widget (`date_icon_widget_info.xml` 1×1, `countdown_widget_info.xml` 3×1, dan `monthly_calendar_widget_info.xml` 4×3 default resizable `3×2` ↔ `4×3` ↔ `4×4`).
- **Spesifikasi Widget Resmi Jawa & Islam (`TGL-066`)**: Menambahkan `TanggalanWidgetSpec.java` (+ mirror `TanggalanWidgetSpec.kt`) dan memperbarui 13 drawable borderless + layout `widget_countdown.xml`, `widget_monthly_calendar.xml`, `widget_monthly_calendar_compact.xml`: sudut **square-circle seragam** (`13dp` penuh / `10dp` ringkas), **pita timeline tanggal berjalan** (tgl 1 → hari ini), kontras tinggi Mode Gelap (`#FFFFFF`, `#CBD5E1`, `primaryInkDark`, `#FF9494`, `#FFE082`, `0.48f`), 14 palet resmi (`00`–`13`), `onAppWidgetOptionsChanged()` otomatis, pill `Libur Nasional` / `Cuti Bersama` (auto-sembunyi bila kosong), pill solid **Event Terdekat** + pill tonal **Catatan Islam** (titik hijau), tombol `+` deep-link langsung ke editor acara, dan perhitungan Hijriah/Pasaran/Weton offline di Java.

### Changed
- **Mesin Widget Native Zero-Lag (`TGL-067`)**: Memindahkan seluruh render bitmap widget ke thread latar (`Executors.newSingleThreadExecutor()`), menambahkan `LruCache<String, Bitmap>` (batas aman 4 MB, lebar grid `<= 720px`), `partiallyUpdateAppWidget()` untuk pembaruan hitung mundur ringan, debounce `>= 250ms` untuk lonjakan perubahan tema/agenda, serta pendaftaran receiver `DATE_CHANGED`/`TIME_CHANGED`/`TIMEZONE_CHANGED`/`BOOT_COMPLETED`/`MY_PACKAGE_REPLACED` pada ketiga widget.
- **Pipeline CI & Bridge Sinkron (`TGL-068`)**: Memperbarui `.github/workflows/build-apk.yml` untuk menyalin `drawable-nodpi/*.png` dan memvalidasi seluruh 13 drawable, 3 preview PNG, 7 layout, dan 3 provider XML widget; memperluas payload `syncWidgetData` (`nextCuti*`, `nextEventTime`, `nextEventLocation`, `islamicNoteText`, CSV penanda bulan, `hijriOffset`, `weekStart`) tanpa regresi fitur Sesi #14–#15.

## [0.2.1-beta] - 2027-01-02

- **`versionName`:** `0.2.1-beta` | **`versionCode`:** `24` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Smart Event Parse Offline (`TGL-007`)**: Menambahkan parser jadwal bilingual Indonesia & Inggris (`src/lib/smartParse.ts`) yang mengekstrak judul, tanggal (`hari ini`, `besok`, `lusa`, nama hari, `12 Jan`, `12/01/2027`), jam mulai/selesai (`jam 9`, `09.30`, `14:00-15:30`, `pukul 7 malam`), dan lokasi (`di <tempat>`) tanpa izin baca notifikasi. Terintegrasi via pill **Tempel & Isi Otomatis** + deteksi paste judul dengan konfirmasi **Terapkan** di `QuickAddModal` serta preview 1 baris di `BottomQuickBar`.
- **Tautan Rapat Kustom & Undangan Peserta Dinamis (`TGL-008`)**: Mengganti tombol Jitsi tunggal menjadi pilihan cepat **Google Meet**, **Zoom**, **Jitsi**, dan **Tautan Lain** (validasi `https://`), tombol **Gabung Rapat** & **Bagikan Undangan** (`navigator.share` / salin teks) di `EventDetailSheet`, input peserta berbasis chip dinamis, dukungan **Contact Picker API**, serta riwayat peserta lokal di `localStorage`.
- **Pustaka 24 Stiker Vektor SVG Ringan (`TGL-009`)**: Menambahkan `src/data/stickers.ts` & `src/components/StickerPicker.tsx` (24 stiker inline SVG dalam 4 kategori, tanpa PNG/animasi berat agar tetap 60/120fps) dengan field `stickerId?: string` backward-compatible pada `CalendarEvent`, tampil di sel bulan normal, mode melar, agenda timeline, dan detail acara.

### Changed
- **Verifikasi `TGL-005`/`TGL-006` & Sinkronisasi `README.md` (`TGL-010`)**: Memperketat penanganan error dengan toast bahasa Indonesia yang jelas pada `deviceSync.ts` / `DeviceSyncView.tsx` (`openDeviceSyncAppSettings` mengembalikan boolean, toast saat izin ditolak/gagal baca) dan `attachments.ts` (`openAttachmentSafe` / `downloadAttachmentSafe`), serta menyinkronkan `README.md` dengan arsitektur APK aktual.

## [0.2.0-beta] - 2027-01-02

- **`versionName`:** `0.2.0-beta` | **`versionCode`:** `23` (see [`VERSIONING.md`](./VERSIONING.md); rollover resmi dari `0.1.10-beta` ke `0.2.0-beta`)

### Changed
- **Kalender 6 Baris Minggu GPU 1:1 (`TGL-062`)**: Menghapus animasi `clip-path`, `will-change: clip-path`, dan toggle `.is-stretched` pasca-drag. Kalender kini dibagi menjadi 6 baris `.t-week-row` absolut yang bergerak murni dengan `translate3d`, pill acara selalu berada di DOM dan *fade-in* kontinu (`--t-pill-op`, `--t-pill-y`) sejak pixel pertama tarikan ke bawah, viewport `overflow: hidden` tersinkronisasi penuh dengan `.t-agenda-zone` solid (`z-index: 4`) sehingga baris `25–31` tidak pernah overlap/menembus agenda, dan seluruh gesture sentuh memakai event murni `touchstart`/`touchmove`/`touchend`/`touchcancel`.
- **App Drawer Solid Anti-Ghosting & 1× Swipe (`TGL-063`)**: Memisahkan `.t-drawer-scrim` sebagai sibling dari `<aside className="t-drawer-panel">` (menghapus animasi `opacity` / `tDrawerIn` sehingga panel selalu solid `opacity: 1`). Swipe kanan kini memakai aturan *Gesture Zone* (`x <= 48px` ketat / `<= 92px` aman di bawah header pada Bulan, dan swipe kanan dari mana saja pada halaman non-kalender), tombol **Staggered Lines** instan 1× tap, swipe kiri non-passive langsung di `<aside>` menutup pada `dx < -48px || vel < -0.25 px/ms` dengan `snapTo` sinkron, serta `visibility`/`pointer-events` dibersihkan tepat saat `transitionend`.
- **Optimasi 60/120fps WebView Android (`TGL-064`)**: Membatasi `will-change` hanya pada 3 layer aktif (`.t-drawer-panel`, `.t-calendar-rows`, `.t-agenda-zone`), mematikan sementara `mask-image` `.t-drawer-scroll` saat drawer bergerak (`.is-drawer-moving`), meng-clamp `dt <= 0.032s` berbasis `performance.now()` pada spring, menambahkan `android:hardwareAccelerated="true"` di `AndroidManifest.xml` & CI patcher, serta menambahkan inline boot `<script>` di `index.html` untuk menghilangkan kedipan Mode Terang saat membuka aplikasi dalam Mode Gelap.

## [0.1.10-beta] - 2027-01-02

- **`versionName`:** `0.1.10-beta` | **`versionCode`:** `22` (see [`VERSIONING.md`](./VERSIONING.md); `.10` wajib sebelum naik ke `0.2.0-beta`)

### Fixed
- **Swipe Kiri Menutup App Drawer & Frame Lag (`TGL-059`)**: Memperbaiki stale closure pada `requestAnimationFrame` dengan `pendingProgressRef`, mengunci scroll vertikal (`.t-drawer-scroll.is-dragging` + `touchAction: 'none'`) selama drag kiri aktif, memperbaiki ambang `onPointerCancel` / `onLostPointerCapture` berbasis arah & kecepatan (`dx < -28 || vel < -0.2`) agar drawer tidak memantul terbuka, serta menambahkan `snapTo(targetOpen)` sinkron yang membatalkan `rAF` tertunda sebelum memanggil `onSetOpen`.
- **Swipe Kanan Membuka App Drawer (`TGL-060`)**: Menambahkan strip tepi kiri tak terlihat `.t-drawer-edge-strip` (`width: 28px`, tepat di gutter margin luar grid tanpa menutupi tanggal Senin), mengganti listener sentuh global ke `touchstart`/`touchmove`/`touchend`/`touchcancel` (`touchmove` non-passive yang memanggil `e.preventDefault()` hanya saat arah kanan dikonfirmasi di zona `<= 44px` penuh atau `<= 92px` di bawah header), membatalkan drag di `CalendarGrid` dan `useVerticalCollapseSwipe` lebih awal saat `dx > 4 && dx > Math.abs(dy)` sebelum `setPointerCapture`, serta memanggil `snapTo(shouldOpen)` secara sinkron saat jari dilepas.
- **Swipe Atas/Bawah Kalender Bulanan Bebas Lag, Scroll Dobel & Stak (`TGL-061`)**: Mengubah `.t-month-card.is-gpu-collapse` dan `.t-pager-viewport.is-gpu-collapse` ke `touch-action: none`, menghapus panggilan `window.scrollBy` ganda dari `useVerticalCollapseSwipe`, menambahkan guard `touchmove` non-passive pada `.t-agenda-zone` untuk mencegah overscroll WebView Android merebut tarik turun di `scrollY <= 2`, menghapus reflow `grid-auto-rows` / `height` 126 sel di tengah drag (fase stretch memakai GPU `scaleY` dan `.is-stretched` baru aktif saat spring berhenti di `MELAR`), memindahkan update tiap frame ke *direct DOM mutation* CSS Custom Properties (`--t-clip-bottom`, `--t-grid-y`, `--t-stretch-sy`, `--t-agenda-y`) dengan **0 React re-render** selama drag & spring, serta menambahkan hysteresis bersih `36px` / `±0.35` pada `settleCollapseTarget`.

## [0.1.9-beta] - 2027-01-02

- **`versionName`:** `0.1.9-beta` | **`versionCode`:** `21` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Ikon Launcher Gabungan Tanggal + Palet Tema (`TGL-054`)**: Menambahkan generator `scripts/generate-daily-palette-icons.py` yang menghasilkan **434** variasi `<activity-alias>` `.DayIcon_{code}_{dd}` (14 palet `00`–`13` × 31 tanggal `01`–`31`, hanya `.DayIcon_00_01` `enabled="true"` saat install awal) beserta ikon monokrom `scaleX/Y="0.64"`. `DynamicDateIconManager` & `TanggalanUpdatePlugin` kini menyinkronkan warna tema aktif, Mode Nusantara auto-bulanan, dan tanggal harian langsung pada ikon utama, serta workflow `build-apk.yml` menghasilkan seluruh resource XML saat build CI.
- **Posisi Toast Global Lebih Dekat Footer (`TGL-055`)**: Menyesuaikan `.t-toast` menjadi `bottom: calc(20px + env(safe-area-inset-bottom, 0px))` pada halaman tanpa bar bawah (`.no-floating-bar`) dan `bottom: calc(74px + env(safe-area-inset-bottom, 0px))` pada halaman dengan bar mengambang (`.has-floating-bar`), tetap dengan animasi murni `transform` + `opacity` tanpa blur.
- **Halaman `Tentang Tanggalan` (`TGL-056`)**: Menghapus accordion `Detail penyimpanan & riwayat versi` di Setelan, mengganti label `Cek Pembaruan` menjadi **`Tentang Tanggalan`** (subteks `Versi v${APP_VERSION_NAME}`, menyembunyikan `versionCode`), dan menambahkan sub-halaman baru berisi kartu `Pembaruan Aplikasi` (status, versi terpasang, terakhir dicek, `BARU · Apa yang Baru`) serta kartu `Fitur Utama Tanggalan` tanpa tombol `Cek Pembaruan Sekarang`.
- **Redesign App Drawer & Swipe Tepi Kiri (`TGL-057`)**: Menghapus teks judul `Tanggalan` di kiri atas drawer (menyisakan tombol setelan di kanan atas), menghapus baris `Tema & Ikon` dan `Pengaturan`, menghapus seluruh garis pemisah horizontal, menata ulang menu menjadi 4 kartu tonal lembut (`Tampilan Kalender`, accordion `Ponsel saya` dengan chevron SVG berputar `180°` dan pill status `Aktif`/`Sembunyi` tanpa checklist, `Fitur`, `Data`), serta meningkatkan deteksi swipe tepi kiri (`startX <= 32` penuh + zona aman Samsung `33..92px`) dengan handler `pointerup`/`pointercancel`/`lostpointercapture`.
- **Swipe Vertikal Kalender Halus Berbasis GPU (`TGL-058`)**: Mengganti animasi `height` per-frame pada collapse kalender bulanan menjadi `clip-path` + `translate3d` + `opacity` (`cubic-bezier(0.22, 1, 0.36, 1)` `260ms`, `touch-action: pan-y`), melakukan memo-isasi `DayCell`, mem-precompute metadata Hijriah/Jawa/libur/acara 3 bulan, dan menjaga sinkronisasi posisi agenda (`280px` shift) tanpa `backdrop-filter: blur`.

## [0.1.8-beta] - 2027-01-02

- **`versionName`:** `0.1.8-beta` | **`versionCode`:** `20` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Widget Ikon Dinamis `1×1` (`TGL-050`)**: Menambahkan `DateIconWidgetReceiver` (`widget_date_icon.xml`, `date_icon_widget_info.xml`, `strings_widgets.xml`) yang menggambar logo resmi Tanggalan (`rx=280`, kapsul atas, angka tanggal `1–31`, motif `▬ ● ●`) lewat `Canvas` + `Paint` tersinkron penuh ke 14 palet melalui `tanggalan_widget_prefs`. Auto-refresh saat ganti tanggal/waktu/zona waktu/boot/update.

### Changed
- **Scroll Setelan & Satu Header Bersih (`TGL-049`)**: Menghilangkan duplikasi header `< Setelan` dan memindahkan area scroll ke `.t-set-scroll` (`flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y`) di dalam `.t-set-shell` (`height: 100dvh; overflow: hidden`) serta melepas `contain: layout paint` pada `.t-set-group` agar scroll vertikal mulus di Android WebView.
- **Ikon Dinamis Opsi C (`TGL-050`)**: Menghapus alias statis `.LauncherIcon00..13` dari alur `DynamicDateIconManager` dan patcher manifest CI sehingga APK hanya memuat tepat `31` `<activity-alias>` (`.DayIcon01..31`) dengan hanya `.DayIcon01` aktif saat install awal. Memperbarui catatan Hero Card Setelan untuk mengarahkan pengguna ke **Widget Ikon 1×1**.
- **Polish Toast Global (`TGL-051`)**: Memindahkan `.t-toast` tepat di atas bar bawah (`bottom: calc(84px + env(safe-area-inset-bottom, 0px))`), pill ramping tanpa border dengan Good Shadow serasi tema terang/gelap, animasi murni `transform` + `opacity`, dan pesan 1 baris singkat.
- **Progres Update di Bilah Notifikasi Android (`TGL-052`)**: Menghapus banner progres hitam di dalam aplikasi dan menambahkan notifikasi progres senyap (`tanggalan_updates`, `IMPORTANCE_LOW`, throttle `≥ 2%` atau `≥ 350ms`) di `TanggalanUpdatePlugin` dengan ketuk-untuk-instal (`PendingIntent`), penanganan gagal, serta penghormatan izin `POST_NOTIFICATIONS` Android 13+.
- **Regression Guard (`TGL-053`)**: Menjaga seluruh fitur Sesi #9–#10 (kartu `Mode Layar`, sub-halaman 12 `Bahasa`, libur & cuaca GPS otomatis, preview `Rasio Layar Lebar`, accordion SVG chevron, scrollbar tersembunyi, fade 3 tahap tanpa blur).

## [0.1.7-beta] - 2027-01-02

- **`versionName`:** `0.1.7-beta` | **`versionCode`:** `19` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Kartu Visual `Mode Layar` (`TGL-043`)**: Mengubah pemilih mode tampilan menjadi 3 kartu mini-kalender sejajar (`Terang`, `Gelap`, `Sistem` diagonal) tanpa border dan tanpa checklist.
- **Sub-halaman `Bahasa` 12 Bahasa (`TGL-044`)**: Menambahkan 2 grup kartu bahasa (`Indonesia & Internasional`: `ID`, `EN`, `MS`; `Bahasa Daerah Nusantara`: `JV`, `SU`, `MA`, `MI`, `BJ`, `BA`, `BT`, `SA`, `BU`) dengan badge kode bulat, pill `Aktif`, serta pembaruan teks global langsung.
- **Pratinjau Hidup `Rasio Layar Lebar` (`TGL-047`)**: Memperluas dukungan split-screen landscape/tablet (`50:50`, `70:30`, `90:10`) dan menambahkan diagram mini interaktif (`Kalender` | `Agenda`) di Setelan.

### Changed
- **Wilayah Hari Libur Otomatis (`TGL-045`)**: Menghapus pilihan manual wilayah libur; otomatis mengikuti bahasa aktif (`ID` & bahasa daerah → Indonesia SKB 3 Menteri, `MS` → Malaysia, `EN` → Singapore/International) dengan baris info read-only di opsi lanjutan.
- **Cuaca Lokal Otomatis GPS (`TGL-046`)**: Menghapus pencarian kota manual di Setelan, menambahkan izin `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION` di patcher `build-apk.yml`, serta lookup GPS ramah satu kali saat pertama pakai (disembunyikan tanpa error bila ditolak).
- **Polish Accordion, Scrollbar & Feel Touch (`TGL-048`)**: Mengganti chevron menjadi SVG membulat di dalam pill lingkaran berputar `180°`, animasi `grid-template-rows: 0fr -> 1fr`, menyembunyikan seluruh scrollbar di Setelan, serta menjaga efek tekan responsif dan fade 3 tahap tanpa blur.

## [0.1.6-beta] - 2027-01-02

- **`versionName`:** `0.1.6-beta` | **`versionCode`:** `18` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Widget Home & Lock Screen Native Java (`TGL-001`)**: Menambahkan `MonthlyCalendarWidgetReceiver` (tanggal Masehi, Weton/Pasaran, Hijriah, agenda/libur terdekat) dan `CountdownWidgetReceiver` (hitung mundur `H-X` libur nasional SKB 3 Menteri atau agenda terdekat) dengan `WidgetPrefs`, layout `24dp` borderless Light/Dark, string resource AAPT2-safe, bridge WebView (`setWidgetOpacity`, `syncWidgetData`), serta auto-refresh harian dari `DateIconReceiver` dan `DateIconMidnightWorker`.

### Changed
- **Penyatuan Sistem Ikon Dinamis (`TGL-002`)**: Menyatukan `.DayIcon01..31` dan `.LauncherIcon00..13` (tepat `45` `<activity-alias>` di workflow APK, hanya `.DayIcon01` aktif saat install awal) dalam `DynamicDateIconManager` (`tanggalan_icon_prefs`: `icon_mode`, `icon_palette`). Memilih salah satu dari 14 warna Tema Global otomatis menyinkronkan ikon launcher dan tetap terjaga saat ganti tanggal/boot/update.
- **Redesign Menu Setelan 5 Kartu Bersih (`TGL-042`)**: Menghapus blok terpisah `Paket Ikon Dinamis (14 Warna)`, tombol shape, `Unduh SVG`, serta banner pintasan papan ketik. Menata ulang menjadi 5 kartu bersih (`Tema & Ikon Launcher` dengan pratinjau dinamis + badge `Sinkron otomatis` + grid 2 kolom 14 palet, `Tampilan`, `Widget Beranda` dengan slider `20%–100%` + pratinjau real-time, `Notifikasi & Hari Penting`, `Data & Aplikasi` menampilkan hanya `versionName`) lengkap dengan fade 3 tahap tanpa blur.

## [0.1.5-beta] - 2027-01-02

- **`versionName`:** `0.1.5-beta` | **`versionCode`:** `17` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Sinkron kalender perangkat (poin 2)**: plugin kalender Android dua arah dengan dedupe uid/externalId, tombol Sinkronkan sekarang berfungsi, izin READ_CALENDAR + WRITE_CALENDAR ditambah dan divalidasi di workflow build.
- **Database SQLite + multi-kalender (poin 3)**: migrasi aman dari penyimpanan lama dengan cadangan, verifikasi, dan rollback.
- **Detail acara lanjutan (poin 4)**: lembar detail, ubah/hapus hanya kejadian ini vs seluruh seri, isi lampiran tersimpan dan bisa dibuka/diunduh, undangan .ics METHOD:REQUEST lewat berbagi/email.
- **Cuaca Open-Meteo (poin 5)**: opt-in, mati bawaan tanpa jaringan, atribusi CC BY 4.0.
- **Hijriah tiga metode**: Kemenag bawaan (1 Jan 2027 = 23 Rajab, Jumat Pon), NU berbasis ikhbar (1 Jan = 22 Rajab; bulan tanpa ikhbar dilabeli perkiraan), Umm al-Qura.

## [0.1.4-beta] - 2027-01-01

- **`versionName`:** `0.1.4-beta` | **`versionCode`:** `16` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Agenda Timeline Bersih (`TGL-036`)**: Menghapus kartu merah duplikat Libur Nasional dan daftar task ring di `MonthAgenda`. Badge tanggal (`1 JUM`) tampil sebagai tonal squircle (`var(--t-primary-soft)`), timeline 3 kolom `[jam] [rail] [card]` memiliki garis lurus `1.5px` dengan titik tepat di tengah vertikal tiap kartu, teks kartu seragam putih tajam `#FFFFFF`, dan judul **`Libur & Cuti Bersama (ID)`** serta **`Catatan Penting Hari Islam`** dipindah ke luar/atas kartu dengan warna berbeda (merah lembut semantik vs turunan tema aktif).
- **Redesign Add Event (`TGL-037`)**: Strip 7 hari ringkas di atas, input judul besar bersih *borderless*, baris inline (`Semua hari`, `Mulai`, `Selesai`, `Ulangi`), deretan titik warna 1-tap **tanpa border, tanpa ring, dan tanpa checklist** yang memanjang halus menjadi kapsul motif logo (`24px → 44px`), serta tombol footer mengambang **`Batal`** / **`Simpan`** tanpa ikon checklist.
- **App Drawer GPU Anti-Stuck (`TGL-038`)**: Pergerakan buka/tutup/drag dipindah ke `transform: translate3d(...)` + `opacity` lewat `useRef` + `requestAnimationFrame` tanpa React `setState` per frame, lengkap dengan handler `pointerup`, `pointercancel`, dan `lostpointercapture` agar tidak pernah macet di tengah.
- **Optimasi Global Smooth (`TGL-039`)**: Menghapus seluruh `backdrop-filter: blur(...)`, menambahkan `contain: layout paint` secara aman pada kartu/panel utama, dan memo-isasi komponen (`MonthAgenda`, `IslamicNotesCard`).
- **Kontras Dark Mode AA (`TGL-040`)**: Memisahkan token fill aksi (`--t-primary` kontras dengan `#FFFFFF`) dari token teks/ikon terang (`--t-primary-ink`, target WCAG AA ≥ 4.5:1 di seluruh 14 palet termasuk Burgundy, Teal, Navy, Forest), memperbaiki spesifisitas selector `html.dark[data-mode="dark"]`, dan memperjelas lapisan permukaan gelap (`#0E1117` → `#181D27` → `#232A38` → `#313B4E`).
- **Fade Header & Footer 3 Tahap (`TGL-041`)**: Menambahkan overlay *edge fade* `linear-gradient` 3 tahap (`100%` → `65%` → `0%`) tanpa blur pada header atas, footer bawah, dan area scroll Editor dengan padding memadai agar item atas/bawah terbaca utuh 100%.

## [0.1.3-beta] - 2027-01-01

- **`versionName`:** `0.1.3-beta` | **`versionCode`:** `15` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Penanda Bulan Motif Logo (`TGL-033`)**: Penanda `.t-marker-dot` pada Month View normal diubah mengikuti motif bawah ikon launcher (**`▬ ● ●`**): penanda pertama berbentuk stripe/kapsul pendek (`9px × 4px`, `border-radius: 9999px`) dan penanda kedua dst. berbentuk titik bulat (`4px × 4px`, `gap: 2px`), tersusun horizontal rapi di bawah teks **Pasaran Jawa**.
- **Safe Zone & Proporsi Ikon Launcher (`TGL-034`)**: Skala adaptif seluruh 62 vector drawable (`ic_day_01..31.xml` & `*_mono.xml`) disesuaikan dari `0.74` ke **`0.64`** (`pivotX="512" pivotY="512"`), motif bawah **`▬ ● ●`** disimetriskan tepat di tengah (`cx=512`), serta angka tanggal (`01`, `10–19`, `21`, `27`, `28`, `31`) di-centering ulang secara optik dengan `strokeWidth="64"` konsisten dan latar bersih `#F2FBFB`.
- **Editor Acara Safe-Area & Harmoni Tema (`TGL-035`)**: Backdrop Editor diberi jarak atas aman di bawah status bar Android (`calc(env(safe-area-inset-top, 24px) + 12px)` dan `max-height: calc(100dvh - env(safe-area-inset-top, 24px) - 16px)`), sudut atas membulat `26px`, serta seluruh permukaan, grup kartu *borderless* dengan Good Shadow, ikon, switch aktif, chip, dan tombol **`Simpan`** terikat penuh ke token palet aktif (`--t-primary`, `--t-surface`, `--t-surface-elevated`, `--t-surface-tonal`) baik di mode terang maupun gelap.

## [0.1.2-beta] - 2027-01-01

- **`versionName`:** `0.1.2-beta` | **`versionCode`:** `14` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Swipe Vertikal Menyeluruh (`TGL-027`)**: Hook `useVerticalCollapseSwipe` diterapkan pada `.t-agenda-zone` (membungkus `MonthAgenda`, daftar libur, dan `IslamicNotesCard`) sehingga menarik ke atas/bawah di area tengah maupun bawah langsung mengalirkan transisi *collapse* ↔ *normal* ↔ *stretch* dan scroll saat `scrollY === 0` tanpa putus.
- **Anti-Lag Swipe Antar Bulan (`TGL-030`)**: Drag horizontal track 3-bulan di `CalendarGrid` dipindah dari React state ke `useRef` + `requestAnimationFrame` + direct DOM `translate3d(...)` tanpa re-render 126 sel per frame, ditambah `will-change: transform` dan `contain: layout paint`, serta snap `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Pill Tanggal Hari Ini & Terpilih Tanpa Border (`TGL-028`)**: Outline tegas pada `.is-today:not(.is-selected)` diganti pill tonal lembut tanpa border (`color-mix` 16% / 24% aksen). `.is-selected` memakai aksen solid dengan Good Shadow lembut dan transisi halus.
- **Popup "Apa yang Baru" Ringkas (`TGL-029`)**: Modal dibatasi `max-height: 58vh`, `padding: 18px 16px`, `border-radius: 24px`, semua poin tampil ringkas 1 baris dalam satu wadah tonal lembut, dan tombol **`Mengerti`** selalu terlihat tanpa scroll.
- **Ikon Search Header (`TGL-031`)**: Mengganti ikon Search bawaan dengan SVG ramping `SearchHeaderIcon` (`strokeWidth="2.1"`, `strokeLinecap="round"`) serasi dengan **Staggered Lines**.
- **Padding Bawah Anti-Tertutup (`TGL-032`)**: Menambahkan `padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px))` pada `.t-main-container` dengan `overflow-y: visible` agar batas bawah kartu terakhir tampil penuh di atas bar `Tambah acara`.

## [0.1.1-beta] - 2027-01-01

- **`versionName`:** `0.1.1-beta` | **`versionCode`:** `13` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Penanda Bulan Normal (`TGL-020`, `TGL-022`)**: `.t-cell-dots` / `.t-marker-dot` dikembalikan ke titik kecil berwarna sejajar horizontal (`flex-direction: row`, `4.5px × 4.5px`, `gap: 2px`, `border-radius: 9999px`, maks 4 titik) dengan tinggi sel normal `52px` sehingga teks **Pasaran Jawa** (`Legi`, `Pahing`, `Pon`, `Wage`, `Kliwon`) tampil jelas di bawah angka tanggal tanpa tertindih.
- **Tampilan & Batas Melar (`TGL-021`)**: Saat ditarik ke bawah, acara tampil sebagai pill satu baris rapi (`border-radius: 9999px`, `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis`, tinggi `17px`, `padding: 0 5px`, `font-size: 0.56rem`). Tinggi melar dibatasi proporsional `rowH = 52 + prog * 26` (maks `~78px` per baris).
- **Full-Area Swipe & Hapus Handle (`TGL-023`)**: Gestur swipe vertikal dengan axis-lock halus & handoff scroll aktif di seluruh `.t-month-card` dan `.t-agenda`; elemen garis `.t-agenda-handle` dihapus.
- **Ikon Menu (`TGL-024`) & Perapihan Header (`TGL-026`)**: Ikon hamburger diganti menjadi **Staggered Lines** (SVG `viewBox="0 0 24 24"`) di topbar utama, Sampah, dan Kelola kalender. Header menggunakan layout `grid-template-columns: 1fr auto 1fr` agar pill nama bulan pas memeluk teksnya (`fit-content`) dan tombol Cari serta Tanggal Hari Ini presisi `40×40` berbayangan Good Shadow.

### Fixed
- **Swipe Kanan Buka App Drawer (`TGL-025`)**: Listener swipe kanan di `App.tsx` menggunakan capture phase dengan zona aman diperlebar (`92px`), overlay `.t-edge-swipe` dinonaktifkan agar tidak memblokir tap/swipe, dan `CalendarGrid` / `MonthAgenda` melepas drag kanan dari tepi kiri ke `AppDrawer` tanpa `setPointerCapture` maupun `stopPropagation()`.

## [0.1.0-beta] - 2027-01-01

- **`versionName`:** `0.1.0-beta` | **`versionCode`:** `12` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Month View (`TGL-012`, `TGL-016`)**: Penanda normal diubah dari titik bulat menjadi bar horizontal tipis (`height: 3.5px`, `width: 78%`, `gap: 2px`, maksimal 3 tumpuk rapi). Saat grid ditarik melar, `.t-cell-pill` berbentuk persegi panjang membulat (`border-radius: 5px`, rata kiri, `-webkit-line-clamp: 2`, tanpa `scale` teks gepeng). Gesture swipe up/down tetap elastis 1:1.
- **Editor Acara (`TGL-013`, `TGL-018`)**: `.t-bottom-bar` beserta FAB (`+`/`×`) disembunyikan penuh saat editor terbuka agar tidak menutupi form atau tombol Simpan; tinggi `.t-editor-row` dan `Batal`/`Simpan` dirampingkan ke `min-height: 44px`, `.t-option-pill` ke `min-height: 38px`.
- **Year View (`TGL-014`)**: Grid mobile diubah menjadi `grid-cols-3 lg:grid-cols-4` agar 12 bulan (3×4) tampil utuh dalam satu layar HP dengan kartu mini `border-radius: 14px`, padding `8px 6px`, dan sel tanggal `17px` / `8.5px`.
- **Skala Global (`TGL-015`, `TGL-017`, `TGL-019`)**: Header (`min-height: 48px`), `.t-month-card`, `.t-agenda-head`, `.t-agenda-big` (`1.75rem`), `.t-event-card` (`border-radius: 12px`, padding `8px 11px`, Good Shadow lembut), dan `.t-drawer-row` (`min-height: 42px`) dirampingkan sambil menjaga borderless & Good Shadow light/dark.

### Fixed
- **Predictive Back (`TGL-003`)**: Menambahkan `android:enableOnBackInvokedCallback="true"` pada `MainActivity` melalui manifest patcher di `.github/workflows/build-apk.yml`.
- **Dynamic Icon Post-Update (`TGL-004`)**: Menambahkan `android.intent.action.MY_PACKAGE_REPLACED` pada `DateIconReceiver` (Java, Kotlin blueprint, dan CI manifest patcher) agar ikon tanggal harian langsung tersinkron setelah pembaruan APK.

## [0.0.9-alpha] - 2027-01-01

- **`versionName`:** `0.0.9-alpha` | **`versionCode`:** `11` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Animasi dinamis pola referensi Ferry**: agenda drag collapse spring, cell kalender melar elastis saat ditarik ke bawah dan **menetap** setelah ambang (tidak auto kembali; tarik ke atas/tombol ⌃/Back untuk normal), label acara berbentuk **pill membulat** muncul bertahap saat melar (judul + jam, "+N lagi"), swipe bulan mengikuti jari, drawer swipe tepi kiri, menu bawah pill tambah cepat morph (chips jam/lokasi/pengingat + tombol simpan berputar), tombol + lingkaran berputar 135° saat editor terbuka. Reduced-motion dihormati, borderless Good Shadow terang/gelap.
- **Editor acara pola referensi**: Judul + emoji + titik warna, Semua hari, tanggal mulai → selesai + jam 18.00 → 19.00, Lokasi, kalender, pengingat 10 menit sebelumnya (bisa lebih dari satu + khusus), Jangan ulangi (termasuk Setiap hari dan Selapan), Catatan, Konferensi video (tautan ruang tersimpan), Lampiran (metadata berkas tersimpan lokal), Undangan, zona waktu (GMT+7/+8/+9), Batal | Simpan, hapus ke Sampah dari editor. Semua field tersimpan sebagai data acara lokal dan terlihat saat dibuka ulang; Simpan menjadwalkan pengingat nyata.
- **Acara multi-hari, ulangan harian, warna acara sendiri**; ekspor/impor .ics membawa tanggal selesai, undangan, dan tautan konferensi. Data lama tetap terbaca.

## [0.0.8-alpha] - 2027-01-01

- **`versionName`:** `0.0.8-alpha` | **`versionCode`:** `10` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Sampah nyata** mengikuti pola referensi Ferry: header hamburger + judul Sampah + subjudul jumlah peristiwa + Edit + overflow, catatan hapus permanen 30 hari, kelompok "N hari lagi dihapus" di luar kartu, kartu besar membulat berisi baris jam + bar vertikal warna kalender + judul + subjudul tanggal/jam/lokasi. Disesuaikan tema terang/gelap Tanggalan, borderless Good Shadow, tanpa garis pembatas/border. Hapus acara masuk Sampah, pulihkan ke tanggal semula (pengingat terjadwal lagi), hapus permanen dengan konfirmasi (pengingat batal), kosongkan sampah, retensi 30 hari hapus otomatis, mode Edit pilih banyak pulihkan/hapus, keadaan kosong.
- **Kelola kalender nyata**: 5 kalender bawaan + buat baru (nama/warna), ubah nama/warna, toggle tampil sinkron drawer dan semua tampilan, hapus kalender dengan pilihan acara pindah ke Pribadi / ikut masuk Sampah (Pribadi tidak bisa dihapus), kalender bawaan acara baru. Nama/warna kalender sinkron di grid, agenda, editor, pencarian, dan drawer lewat registri kalender dinamis.

### Fixed
- **Swipe kanan buka drawer di HP**: akar bug zona tangkap 36px menempel tepi ekstrem kalah gesture sistem Samsung dan mudah tertutup elemen lain. Kini pendengar pointer level jendela selebar 72px di bawah header, niat horizontal ditentukan setelah 12px (vertikal tetap scroll, swipe bulan tidak konflik), drawer mengikuti jari, ambang lepas 40px atau kecepatan.

## [0.0.7-alpha] - 2027-01-01

- **`versionName`:** `0.0.7-alpha` | **`versionCode`:** `9` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Notifikasi pengingat benar-benar bunyi** (plugin resmi Capacitor LocalNotifications): editor pilihan tepat waktu/5/10/15/30 menit/1 jam/1 hari/khusus, bisa lebih dari satu; izin Notifikasi + Alarm tepat waktu dengan status terlihat dan tombol pengaturan; notifikasi sistem judul/jam/lokasi dengan aksi Selesai/Tunda 10 mnt/Buka; setelan bunyi/getar/ringkasan pagi 06.00/pengingat bawaan; berulang per kejadian 90 hari, edit/hapus membatalkan jadwal lama, terpasang ulang setelah restart, offline tetap bunyi.
- **Changelog versi di Setelan** dari data Apa yang Baru, versi terinstall ditandai.
- **Setelan gaya referensi**: judul besar + back, pratinjau kalender mini + tombol pill ubah gaya, label seksi di luar kartu, kartu grup membulat berisi baris lega judul+subjudul aksen/toggle — tanpa garis pembatas, tanpa border. Bahasa visual yang sama diterapkan serasih ke semua menu.

### Fixed
- **Swipe kanan buka drawer**: zona tangkap diperlebar (36px, di bawah header), ambang buka diturunkan (52px atau kecepatan), ikuti jari dengan rAF-throttle, gerakan vertikal tetap scroll.
- **Back satu tahap**: paket `@capacitor/app` kini terpasang sehingga listener `backButton` benar-benar terdaftar (sebelumnya kosong, Back langsung keluar); editor/pencarian/drawer tutup, agenda expand, tampilan balik sebelumnya/Bulan, hanya basis Bulan keluar.
- **Auto-download updater**: cache cek 6 jam dihapus, aplikasi mengecek rilis baru setiap dibuka dan mengunduh sendiri tanpa tombol; status terlihat di Setelan.
- **Skala global diperkecil proporsional** (target sentuh tetap >=48px), judul header utuh tidak terpotong, ikon status bar kontras mengikuti tema.
- **Fader footer tidak bocor di drawer**: panel drawer solid penuh, mask bawah dihapus, fader hanya permukaan utama.
- Global rapih/smooth/feel touch/no lag: animasi transform/opacity, tanpa blur berat saat scroll, satu bahasa visual borderless Good Shadow terang/gelap.

## [0.0.6-alpha] - 2027-01-01

- **`versionName`:** `0.0.6-alpha` | **`versionCode`:** `8` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Good Shadow di semua permukaan**: bayangan dua lapis lembut tinted mengikuti aksen/tema (blur besar, opacity rendah, offset kecil) di kartu, pill header, FAB, drawer, modal/editor, popup Apa yang Baru; mode gelap lebih halus, shadow abu keras diganti.

## [0.0.5-alpha] - 2027-01-01

- **`versionName`:** `0.0.5-alpha` | **`versionCode`:** `7` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Tampilan Minggu, Hari, Jadwal, dan Pengingat** gaya kartu dari drawer, memakai data acara asli + filter kategori: Minggu strip 7 hari Senin-pertama + chip seharian/libur + garis waktu per jam blok solid + garis sekarang merah; Hari kepala tanggal besar + pasaran/Hijriah + garis waktu satu kolom; Jadwal agenda mendatang dikelompokkan per hari; Pengingat kelompok Lewat/Hari ini/Besok/Minggu ini dengan ring ketuk-selesai yang tersimpan per kemunculan (notifikasi pengingat belum bunyi, tahap berikutnya).
- **Smooth, dinamis, borderless, light/dark sesuai tema** di tampilan baru: transisi transform/opacity, target sentuh besar dengan umpan balik tekan, tanpa garis tepi tipis (tonal + shadow lembut), warna mengikuti token tema/palet aktif di mode terang dan gelap.
- **Header fade + pill di semua tampilan**: konten memudar lembut di bawah header mengikuti tema terang/gelap, tombol menu/pencarian/hari ini dan judul dibalut pill tonal shadow lembut, safe-area aman, tanpa border/blur berat.
- **Drawer dibenahi menyeluruh**: ikon Libur & Long Weekend diganti ikon bendera (ikon bintang/sparkles tidak dipakai lagi di mana pun), chevron "Ponsel saya" benar-benar membuka/menutup daftar kategori dengan animasi halus + status tersimpan, jarak/highlight konsisten tanpa garis.
- **Alat/Tools diselaraskan** dengan gaya kartu + Setelan: kartu/input tanggal-angka/chip cepat/panel hasil satu bahasa visual (radius, tonal, shadow lembut, tanpa border, aksen kartu mengikuti tema terang/gelap, hasil besar terbaca, target sentuh ≥48px); semua hitungan tetap persis.
- **Popup "Apa yang Baru"** sekali per versi setelah update terinstall dan aplikasi dibuka (isi dari data changelog di aplikasi, bahasa pengguna; install pertama tidak diganggu), gaya kartu borderless mengikuti tema, tombol Mengerti pill.
- **Setelan + drawer dirapikan** (dari screenshot HP): divider garis tipis Setelan dihapus (pemisah jarak/tonal), pill pilihan min 48px, `theme-color` mengikuti tema terang/gelap; kepala drawer tidak terpotong safe-area, hanya satu baris aktif ter-highlight (Tema & Ikon tidak lagi ikut menyala bersama Pengaturan), jarak baris konsisten, pemisah drawer tonal tanpa garis titik, scroll drawer mulus + fader bawah lembut.
- **Back satu tahap + swipe drawer**: tombol/gestur Back Android (plugin App Capacitor native, tanpa dependensi JS baru) dan Back browser mundur satu tingkat — tutup editor/pencarian, tutup drawer, kembangkan agenda menyusut, kembali tampilan sebelumnya/Bulan — baru keluar di Bulan paling dasar. Swipe dari tepi kiri membuka drawer mengikuti jari dengan scrim lembut, swipe kiri menutup, tanpa bentrok swipe bulan/pekan/hari dan scroll vertikal.
- **Tarik agenda Bulan jauh lebih smooth**: mengikuti jari 1:1, rubber-band halus di ujung, lepas dengan spring momentum ke posisi seminggu/penuh, plus fader gradasi lembut di tepi agenda/kartu dan tepi scroll/header/footer mengikuti tema, tanpa blur berat.

## [0.0.4-alpha] - 2027-01-01

- **`versionName`:** `0.0.4-alpha` | **`versionCode`:** `6` (see [`VERSIONING.md`](./VERSIONING.md))

### Fixed
- **Signing tetap aktif**: rilis pertama yang dibangun dengan keystore rilis permanen dari GitHub Secrets, sehingga tanda tangan APK antar-rilis sama dan pembaruan otomatis tanpa tombol bisa memasang di atas versi ini tanpa bentrok paket. (Pemasangan pertama dari versi lama bertanda tangan berbeda tetap perlu uninstall sekali.)

### Changed
- **Gaya kartu Bulan + agenda + editor**: latar lavender lembut, kartu bulan putih sudut membulat dengan judul bulan penuh di tengah, header hari satu huruf (Senin dulu), tanggal terpilih lingkaran biru solid, titik-titik warna kecil penanda acara/libur/puasa, agenda di bawah kartu dengan angka tanggal besar + weton/Hijriah, kartu acara solid berwarna penuh, tugas pengingat ber-ring warna, dan FAB `+` lingkaran biru. Agenda bisa ditarik ke atas (grid kalender menyusut halus jadi satu baris minggu tanggal terpilih, snap) dan ditarik turun untuk mengembang lagi; swipe ganti bulan tetap jalan. Editor acara bergaya sama: strip seminggu di kartu putih, judul besar, baris Seharian/Mulai/Selesai/Ulangi, titik warna kategori, lokasi, pengingat, catatan, tombol Simpan pill biru. Mode gelap memakai kartu gelap di latar gelap dengan aksen yang sama. Drawer + filter kategori, Tahun, Libur, Tools, Tema & Ikon, Pengaturan, Pencarian, data lokal, dan pembaruan otomatis tetap seperti sebelumnya.

### Added
- Acara kini bisa menyimpan **jam selesai**, **lokasi**, dan **pengingat** (menit sebelum acara; pengiriman notifikasinya tahap berikutnya). Ketiganya ikut ekspor/impor `.ics` (jam selesai + lokasi).

## [0.0.3-alpha] - 2027-01-01

- **`versionName`:** `0.0.3-alpha` | **`versionCode`:** `5` (see [`VERSIONING.md`](./VERSIONING.md))

### Fixed
- **Bentrok tanda tangan saat update**: workflow CI sebelumnya membuat keystore fallback baru di setiap run bila secret signing belum ada, sehingga APK antar-rilis beda tanda tangan dan Android menolak memasang di atas versi lama ("paket bentrok dengan paket yang sudah ada"). Workflow kini wajib memakai keystore rilis tetap dari GitHub Secrets dan gagal terang-terangan bila secret belum ada (tidak ada lagi keystore sekali pakai).

### Added
- **Pembaruan otomatis tanpa tombol download/install**: aplikasi Android mengecek rilis GitHub terbaru setiap dibuka (cache cek 6 jam), mengunduh APK baru otomatis di latar belakang dengan banner progres, memverifikasi ukuran + SHA-256 + package + tanda tangan, lalu membuka installer Android otomatis. Pengaturan hanya menampilkan status versi/pembaruan terakhir dicek. Bila installer ditolak/ditunda, pengingat berikutnya pada pembukaan aplikasi berikutnya.

## [0.0.2-alpha] - 2027-01-01

- **`versionName`:** `0.0.2-alpha` | **`versionCode`:** `4` (see [`VERSIONING.md`](./VERSIONING.md))

### Changed
- **Bulan + agenda + drawer (tahap 1)**: pill navbar 5 destinasi dan FAB lama diganti drawer kiri (daftar tampilan Tahun/Bulan, Minggu/Hari/Jadwal/Pengingat berlabel tahap berikutnya, filter kalender lokal per kategori + Libur yang benar-benar memfilter grid/agenda, menu Libur/Tools/Tema & Ikon/Pengaturan), bar atas hamburger + judul bulan singkatan kapital di tengah + cari + tombol hari ini, grid borderless dengan bar acara berwarna bertumpuk (bukan titik), badge hari ini + outline sel terpilih, agenda hari terpilih dengan kartu seharian tint dan baris berjam, pill tambah cepat + tombol `+` lingkaran terpisah, dan latar gelap hitam pekat dengan palet sebagai aksen.

## [0.0.1-alpha] - 2026-12-31

- **`versionName`:** `0.0.1-alpha` | **`versionCode`:** `3` (see [`VERSIONING.md`](./VERSIONING.md))

### Added
- **Live Daily Date Launcher Icon (`1`–`31`, Samsung Calendar Style)**: Added 31 adaptive foreground + monochrome vectors (`ic_day_01`–`ic_day_31`) centered in the 58%–62% safe zone, 31 `mipmap-anydpi-v26/ic_launcher_day_XX.xml` resources, 31 `<activity-alias>` entries (`.DayIcon01` default enabled), `DynamicDateIconManager` (`PackageManager.setComponentEnabledSetting` + `DONT_KILL_APP`), `DateIconReceiver` (`DATE_CHANGED`, `TIME_CHANGED`, `TIMEZONE_CHANGED`, `BOOT_COMPLETED`), and daily midnight `DateIconMidnightWorker` (`WorkManager`).
- **One UI Calendar UI Refinements**:
  - Open, borderless month grid highlighting only the selected date with a clean rounded rectangle and a calm numeral badge for today.
  - Toggleable **`Highlight full-day events`** layer in Settings (**OFF** by default).
  - Horizontal wheel/touch swipe navigation across consecutive months.
  - **`SearchModal`** with a **"Key events"** pill row above calendar/color category filters (`/` shortcut).
  - **Month Widget Transparency** option inside `S07`/`S08` with live preview & `WidgetPrefs.kt` native spec.

### Fixed
- **Zero Remaining Capacitor Blue X Icons**: Purged and replaced ALL legacy mipmap PNGs (`ic_launcher`, `ic_launcher_round`, `ic_launcher_foreground`, `ic_launcher_background`) and `drawable*/splash*` with Tanggalan raster/vector assets; verified via `aapt2 dump badging`.
- **Signed Installable APK (`v1 + v2 + v3`)**: `zipalign -p -f 4` + `apksigner sign` (v1/v2/v3 enabled, using repository release keystore secrets when present or an installable PKCS12 fallback keystore otherwise) and mandatory `apksigner verify --verbose --print-certs` + `AndroidManifest.xml` validation in GitHub Actions.
- **Tanggalan Master Launcher Icon**: Replaced default Capacitor blue X icons across `mipmap-mdpi` through `mipmap-xxxhdpi`, `mipmap-anydpi-v26/ic_launcher{,_round}.xml`, `drawable/ic_launcher_foreground.xml`, `drawable/ic_launcher_monochrome.xml`, and `values/ic_launcher_background.xml` (`#F2FBFB`) using the verbatim Tanggalan `00 Default Teal` SVG master.

### Previously Added
- **Locked `VERSIONING.md`**: Official release channel progression (Alpha `0.0.1-alpha`–`0.0.9-alpha`, Beta `0.1.0-beta`–`0.9.0-beta`, RC `1.0.1-rc`–`1.0.9-rc`, Stable `1.1.0+` with custom `0..10` rollover), strict `+1` `versionCode` rule, and UI visibility rule (`versionName` only in app UI).
- **Dynamic Expanding Pill Bottom Navbar (5 destinations) + Detached FAB `+`**: Dark floating pill dock with `env(safe-area-inset-bottom)`, shared `.floating-blur` (`backdrop-filter: blur(18px)`), outline inactive icons, expanded active capsule with label, and detached floating `+` action button.
- **New Screens**:
  - `S02` **Year Overview** (12-month mini-grids with palette dots and click-to-jump).
  - `S04` **Holidays & Long Weekends** with switchable **`ID` / `MY` / `SG`** regions (Indonesia 2027 exact 18 National Holidays + 8 Cuti Bersama).
  - **`Catatan Penting Hari Islam` Card** on `S01` surfacing 4 Bulan Haram, Sidang Isbat badges, Ayyamul Bidh, Monday–Thursday fasting counts, Arafah, Asyura, Syawal, and Tasyrik prohibitions.
- **Offline Bundled Fonts**: `Plus Jakarta Sans` and `DM Sans` `.woff2` bundled locally under `public/fonts/` with zero CDN dependency.
- **Upgraded Event Editor (`S05`) & Calculators (`S06`)**: Create/Edit mode, non-empty validation, emoji/accent selector, accessible `confirmDelete` modal, Light & Dark Canvas PNG card exports, **Age Calculator**, and **Cek Weton & Kecocokan Neptu**.
- **Settings (`S08`) & Embedded Theme/Icon Studio (`S07`)**: Holiday region switcher, morning daily summary notification toggle, embedded 14-palette theme & adaptive launcher icon studio, displaying `versionName` only (`0.0.1-alpha`).
- **Android 17 Native Companion (`android-native/`)**: Room/SQLite event DB, `WorkManager` daily summary worker + `AlarmManager` exact reminders, Jetpack Glance Home & Lock Screen widgets, 31 `<activity-alias>` live date launcher icons, safe R8/ProGuard rules, and `versionCode = 3`.
- **Automated QA Tests**: Added WCAG 2.1 AA contrast validation across all 14 palettes (Light & Dark), SKB 18+8 verification, MY/SG region check, offline font check, zero duplicate HTML ID scan, and `VERSIONING.md` / `versionCode` UI-hidden verification.
