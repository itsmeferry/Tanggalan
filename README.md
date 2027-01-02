# Tanggalan (`com.tanggalan.fsw`)

**Every Month, a New Mood. Every Day, Connected.**

- **Play Store Title:** `Tanggalan: Multi-Calendar`
- **Short Description:** `Dynamic Material 3 calendar with monthly themes, Hijri, Javanese & holidays.`
- **Version:** `0.1.10-beta` (offline-first, zero login, zero ads, zero tracking SDKs, zero external API keys; cuaca lokal GPS otomatis)

## Fitur Utama

- **Gaya Kartu Bulan-Agenda + Drawer**: latar lavender, kartu bulan putih dengan judul bulan penuh di tengah, tanggal terpilih lingkaran biru, titik warna penanda acara, agenda kartu solid berwarna yang bisa ditarik ke atas (grid menyusut jadi seminggu) dan turun lagi, FAB `+` lingkaran biru; drawer berisi daftar tampilan, filter kalender lokal per kategori, dan menu Tanggalan:
  1. **Calendar (`S01`)**: Kalender bulanan 3-month pager + agenda + kartu **Catatan Penting Hari Islam** (4 Bulan Haram, Sidang Isbat, Ayyamul Bidh, puasa Senin–Kamis, Arafah, Asyura, Syawal, larangan Hari Tasyrik).
  2. **Year (`S02`)**: Ikhtisar 12 bulan dengan mini-grid, aksen palet bulanan, dan penanda libur.
  3. **Minggu / Hari / Jadwal / Pengingat**: strip pekan + garis waktu per jam blok solid + garis sekarang, hari satu kolom dengan pasaran/Hijriah, agenda mendatang per hari, dan pengingat Lewat/Hari ini/Besok/Minggu ini ber-ring ketuk-selesai tersimpan — gaya kartu borderless smooth mengikuti tema light/dark + palet aktif, data acara asli + filter kategori drawer.
  3. **Holidays (`S04`)**: Daftar libur & *Long Weekend* otomatis mengikuti bahasa aktif (`ID` SKB 3 Menteri, `MY` Cuti Umum, `SG` International).
  4. **Tools (`S06`)**: Selisih tanggal, tambah/kurang hari, hari kerja, **kalkulator usia**, **cek weton & kecocokan neptu**, dan **kalkulator selamatan (3–1000 hari)**.
  5. **Settings (`S08` + `S07`)**: 5 kartu bersih (`Tema & Ikon Launcher` dengan pratinjau langsung + grid 14 palet, `Tampilan` dengan 3 kartu visual `Mode Layar`, sub-halaman 12 `Bahasa`, & live preview `Rasio Layar Lebar`, `Widget Beranda` dengan slider transparansi `20%–100%` real-time, `Notifikasi & Hari Penting`, `Data & Aplikasi`), lengkap dengan accordion mulus, tanpa scrollbar, metode Hijriah, pengingat, backup `.ics`, Sampah, dan halaman **`Tentang Tanggalan`**.
- **Event Editor (`S05`)**: gaya kartu dengan strip seminggu, baris Seharian/Mulai/Selesai/Ulangi, titik warna kategori, lokasi, pengingat, catatan, tambah cepat alami, aksen emoji, pengulangan **`Selapan (35 hari)`**, dan drag-and-drop pindah jadwal.
- **Offline Typography & Glass Discipline**: Font `Plus Jakarta Sans` dan `DM Sans` dibundel lokal di `public/fonts/` (tanpa CDN). Edge fade header/footer 3 tahap tanpa `backdrop-filter: blur`.
- **Penyimpanan SQLite (Android)**: acara + multi-kalender dimigrasi satu kali dari localStorage ke SQLite (`@capacitor-community/sqlite`) dengan backup mentah, verifikasi baca-balik, dan rollback otomatis bila gagal; localStorage tetap ditulis sebagai salinan cadangan. Di web data tetap di peramban.
- **Cuaca lokal otomatis GPS**: meminta izin lokasi perangkat secara ramah saat pertama kali dipakai (tanpa input kota manual), mengambil prakiraan Open-Meteo lokal, dan menyimpannya offline. Bila ditolak, kartu cuaca disembunyikan tanpa error. Data cuaca [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).
- **Export**: Canvas PNG (**Light & Dark**) siap kirim WhatsApp dan ekspor/impor `.ics`.
- **Android 17 Native Companion (`android-native/`)**: 3 Widget **RemoteViews** Home & Lock Screen (`MonthlyCalendarWidgetReceiver`, `CountdownWidgetReceiver`, dan `DateIconWidgetReceiver` 1×1 dinamis) yang tersinkron langsung dari WebView, sistem ikon launcher gabungan tanggal + palet tema **`434` `<activity-alias>`** (`.DayIcon_{code}_{dd}`, dihasilkan saat build lewat `scripts/generate-daily-palette-icons.py`), progres pembaruan otomatis di bilah notifikasi Android (`POST_NOTIFICATIONS`), izin lokasi cuaca otomatis (`ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION`), sinkron kalender perangkat dua arah (`READ_CALENDAR` / `WRITE_CALENDAR`), `WorkManager`/`AlarmManager`, serta konfigurasi R8 aman (`android.enableR8.fullMode=false`, `isShrinkResources=false`).

## 14 Palet Tema Dinamis

| Kode | Palet | Primary | Container | Secondary | Tertiary | Surface | On Surface |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `00` | Default Teal | `#006A6A` | `#CCF4F3` | `#D97706` | `#F59E0B` | `#F2FBFB` | `#0E1F24` |
| `01` | Jan · Jawa Timur | `#1E40AF` | `#DBEAFE` | `#F59E0B` | `#0EA5E9` | `#F4F7FF` | `#111827` |
| `02` | Feb · Sumatera Barat | `#9F1239` | `#FFE4E6` | `#CA8A04` | `#BE123C` | `#FFF5F6` | `#1F1215` |
| `03` | Mar · Bali | `#0F766E` | `#CCFBF1` | `#EA580C` | `#D97706` | `#F2FBF9` | `#10201E` |
| `04` | Apr · Jawa Tengah | `#78350F` | `#FEF3C7` | `#B45309` | `#0D9488` | `#FCF8F2` | `#231910` |
| `05` | Mei · Kalimantan | `#166534` | `#DCFCE7` | `#DC2626` | `#EAB308` | `#F3FAF5` | `#122017` |
| `06` | Jun · DKI Jakarta | `#C2410C` | `#FFEDD5` | `#0284C7` | `#FACC15` | `#FFF7F2` | `#24140D` |
| `07` | Jul · Sulawesi Selatan | `#1D4ED8` | `#DBEAFE` | `#B91C1C` | `#D97706` | `#F3F6FF` | `#111827` |
| `08` | Agu · Kemerdekaan RI | `#B91C1C` | `#FEE2E2` | `#E11D48` | `#F59E0B` | `#FFF5F5` | `#1F1111` |
| `09` | Sep · NTT | `#92400E` | `#FEF3C7` | `#1E3A8A` | `#D97706` | `#FDF7F0` | `#22180E` |
| `10` | Okt · Sumut & Aceh | `#4C1D95` | `#EDE9FE` | `#BE123C` | `#D97706` | `#F7F4FF` | `#1A1226` |
| `11` | Nov · Maluku | `#0E7490` | `#CFFAFE` | `#9A3412` | `#15803D` | `#F2FAFC` | `#0E1F24` |
| `12` | Des · Papua | `#065F46` | `#D1FAE5` | `#D97706` | `#BE123C` | `#F2FAF6` | `#0E1F18` |
| `13` | Extra · Burgundy | `#800020` | `#FCE4EC` | `#B45309` | `#D97706` | `#FDF2F5` | `#1F0A10` |

## Verifikasi & Build

```bash
npm install
npm run lint
npm run test
npm run build
```

## Versioning & Build Android (`com.tanggalan.fsw`)

Lihat aturan rilis resmi dan terkunci di [`VERSIONING.md`](./VERSIONING.md).

- Rilis awal: `versionName = "0.0.1-alpha"` dan `versionCode = 1` (strictly `+1` per APK/AAB).
- **Aturan UI:** Hanya `versionName` yang ditampilkan di dalam UI aplikasi; `versionCode` disembunyikan (hanya dicatat di Gradle, `CHANGELOG.md`, dan GitHub Releases).
- Progresi: Alpha `0.0.1-alpha`–`0.0.9-alpha` → Beta `0.1.0-beta`–`0.9.0-beta` → RC `1.0.1-rc`–`1.0.9-rc` → Stable `1.1.0+` (rollover kustom `0..10`; `.10` wajib sebelum naik minor/major).
- Seluruh konfigurasi R8 aman (`android.enableR8.fullMode=false`, `isShrinkResources=false`, ProGuard `-keep`) dan sumber native Android 17 tersedia di folder `android-native/`.
