# Tanggalan (`com.tanggalan.fsw`)

**Every Month, a New Mood. Every Day, Connected.**

Tanggalan adalah aplikasi kalender **offline-first** berbasis **Material 3 Expressive** dengan tema bulanan Nusantara yang dinamis, kalender lengkap **Masehi / Hijriah / Jawa**, daftar libur nasional & cuti bersama Indonesia 2027 (SKB 3 Menteri), kalkulator tanggal & selamatan, serta paket **14 ikon aplikasi adaptif**.

<svg xmlns="http://www.w3.org/2000/svg" width="340" height="88" viewBox="0 0 340 88" role="img" aria-label="Arsitektur Tanggalan">
  <rect x="2" y="4" width="100" height="80" rx="18" fill="#CCF4F3"/>
  <text x="52" y="40" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#006A6A">UI M3</text>
  <text x="52" y="56" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#0E1F24">3-Month Pager</text>
  <path d="M106 44 H118" stroke="#006A6A" stroke-width="2" stroke-linecap="round"/>
  <rect x="120" y="4" width="100" height="80" rx="18" fill="#DBEAFE"/>
  <text x="170" y="40" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#1E40AF">Engines</text>
  <text x="170" y="56" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#111827">Hijri · Jawa · SKB</text>
  <path d="M224 44 H236" stroke="#1E40AF" stroke-width="2" stroke-linecap="round"/>
  <rect x="238" y="4" width="100" height="80" rx="18" fill="#FEF3C7"/>
  <text x="288" y="40" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#92400E">Offline</text>
  <text x="288" y="56" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#22180E">PWA · .ics · PNG</text>
</svg>

## Fitur Utama

- **Material 3 Expressive & Layered Dark Mode** — Mode gelap diturunkan dari hue palet bulanan (bukan hitam pekat `#000000`), tipografi `Plus Jakarta Sans` + `DM Sans` dengan angka tabular, dan sel tanggal berbentuk *squircle*.
- **Zero-Lag 3-Month Pager** — Hanya 3 bulan aktif yang di-mount (sebelumnya, aktif, berikutnya) dengan aturan `contain: layout style paint`, tanpa `backdrop-filter` pada sel tanggal, dan transisi warna ~360ms.
- **Libur Nasional & Cuti Bersama 2027 (SKB 3 Menteri)** — Lengkap dengan rekomendasi otomatis *Long Weekend 2027* dan saran cuti jembatan.
- **Kalender Hijriah Lengkap** — Default **Kemenag RI**, dapat diganti ke **KHGT / Muhammadiyah**, **Urfi**, **Aboge**, atau **Asapon**, koreksi manual **±1 / ±2 hari**, opsi pergantian hari saat **Maghrib**, penanda *sidang isbat*, **4 Bulan Haram**, puasa sunnah (*Senin–Kamis, Ayyamul Bidh, Tasu'a–Asyura, Arafah, Syawal*), serta larangan puasa Hari Tasyrik.
- **Kalender Jawa Lengkap** — **Pasaran**, **Neptu Hari & Weton**, **12 Sasi** + catatan budaya, **Windu**, **30 Wuku**, **Wewaran**, **Pancasuda**, **Pranata Mangsa**, pengulangan acara **selapan (35 hari)**, dan **kalkulator selamatan (3–1000 hari)**.
- **Produktivitas Offline** — Tambah cepat alami (bahasa Indonesia / Jawa / Inggris), drag-and-drop pindah jadwal, impor/ekspor `.ics`, ekspor kartu ringkasan PNG siap kirim ke WhatsApp, dan instalasi PWA (`autoUpdate`).
- **Bahasa Tanpa Bendera & UI Bersih** — Urutan bahasa daerah di atas nasional (`Basa Jawa`, `Bahasa Indonesia`, `English`) tanpa bendera negara, serta pilihan aktif *checklist-free* tanpa border tipis.
- **Paket 14 Ikon Adaptif** — Menggunakan vektor master `rx="280"` squircle dengan lapisan `<monochrome>` Android 17 dan panduan zona aman 60%.

## 14 Palet Tema Dinamis

| Kode | Palet / Bulan | Primary | Container | Secondary | Tertiary | Surface | On Surface |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `00` | Default Teal | `#006A6A` | `#CCF4F3` | `#D97706` | `#F59E0B` | `#F2FBFB` | `#0E1F24` |
| `01` | Jan · Jawa Timur / Malang | `#1E40AF` | `#DBEAFE` | `#F59E0B` | `#0EA5E9` | `#F4F7FF` | `#111827` |
| `02` | Feb · Sumatera Barat | `#9F1239` | `#FFE4E6` | `#CA8A04` | `#BE123C` | `#FFF5F6` | `#1F1215` |
| `03` | Mar · Bali | `#0F766E` | `#CCFBF1` | `#EA580C` | `#D97706` | `#F2FBF9` | `#10201E` |
| `04` | Apr · Jawa Tengah & DIY | `#78350F` | `#FEF3C7` | `#B45309` | `#0D9488` | `#FCF8F2` | `#231910` |
| `05` | Mei · Kalimantan / Dayak | `#166534` | `#DCFCE7` | `#DC2626` | `#EAB308` | `#F3FAF5` | `#122017` |
| `06` | Jun · DKI Jakarta / Betawi | `#C2410C` | `#FFEDD5` | `#0284C7` | `#FACC15` | `#FFF7F2` | `#24140D` |
| `07` | Jul · Sulawesi Selatan | `#1D4ED8` | `#DBEAFE` | `#B91C1C` | `#D97706` | `#F3F6FF` | `#111827` |
| `08` | Agu · Kemerdekaan RI | `#B91C1C` | `#FEE2E2` | `#E11D48` | `#F59E0B` | `#FFF5F5` | `#1F1111` |
| `09` | Sep · NTT | `#92400E` | `#FEF3C7` | `#1E3A8A` | `#D97706` | `#FDF7F0` | `#22180E` |
| `10` | Okt · Sumut & Aceh | `#4C1D95` | `#EDE9FE` | `#BE123C` | `#D97706` | `#F7F4FF` | `#1A1226` |
| `11` | Nov · Maluku | `#0E7490` | `#CFFAFE` | `#9A3412` | `#15803D` | `#F2FAFC` | `#0E1F24` |
| `12` | Des · Papua | `#065F46` | `#D1FAE5` | `#D97706` | `#BE123C` | `#F2FAF6` | `#0E1F18` |
| `13` | Extra · Burgundy | `#800020` | `#FCE4EC` | `#B45309` | `#D97706` | `#FDF2F5` | `#1F0A10` |

## Pengembangan & Build Web / PWA

```bash
npm install
npm run lint
npm run test
npm run build
```

## Build APK Android (`com.tanggalan.fsw`) via Capacitor

1. Tambahkan proyek Android dan sinkronkan hasil build `dist/`:
   ```bash
   npx cap add android
   npx cap sync android
   ```
2. Konfigurasi keamanan R8 pada `android/gradle.properties` dan `android/app/build.gradle`:
   ```properties
   android.enableR8.fullMode=false
   ```
   ```groovy
   buildTypes {
     release {
       minifyEnabled true
       shrinkResources false
       proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
     }
   }
   ```
3. Tambahkan aturan `-keep` pada `proguard-rules.pro`:
   ```proguard
   -keep class com.getcapacitor.** { *; }
   -keep class androidx.work.** { *; }
   -keep class androidx.startup.Initializer { *; }
   ```
4. Daftarkan `<activity-alias>` untuk 14 ikon adaptif (`00`–`13`) di `AndroidManifest.xml` agar ikon launcher mengikuti tema aktif lewat `PackageManager.setComponentEnabledSetting()`.
5. Build APK rilis yang ditandatangani:
   ```bash
   cd android && ./gradlew assembleRelease
   ```
