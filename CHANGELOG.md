# Changelog

All notable changes to **Tanggalan (`com.tanggalan.fsw`)** will be documented in this file.

## [0.0.1-alpha] - 2026-12-31

- **`versionName`:** `0.0.1-alpha` | **`versionCode`:** `2` (see [`VERSIONING.md`](./VERSIONING.md))

### Fixed
- **Signed Installable APK (`v1 + v2 + v3`)**: Replaced unsigned release output with `zipalign -p -f 4` + `apksigner sign` (v1/v2/v3 enabled, using repository release keystore secrets when present or an installable PKCS12 fallback keystore otherwise) and added mandatory `apksigner verify --verbose --print-certs` + `AndroidManifest.xml` validation in GitHub Actions.
- **Tanggalan Master Launcher Icon**: Replaced default Capacitor blue X icons across `mipmap-mdpi` through `mipmap-xxxhdpi`, `mipmap-anydpi-v26/ic_launcher{,_round}.xml`, `drawable/ic_launcher_foreground.xml`, `drawable/ic_launcher_monochrome.xml`, and `values/ic_launcher_background.xml` (`#F2FBFB`) using the verbatim Tanggalan `00 Default Teal` SVG master.

### Added
- **Locked `VERSIONING.md`**: Official release channel progression (Alpha `0.0.1-alpha`–`0.0.9-alpha`, Beta `0.1.0-beta`–`0.9.0-beta`, RC `1.0.1-rc`–`1.0.9-rc`, Stable `1.1.0+` with custom `0..10` rollover), strict `+1` `versionCode` rule, and UI visibility rule (`versionName` only in app UI).
- **Dynamic Expanding Pill Bottom Navbar (5 destinations) + Detached FAB `+`**: Dark floating pill dock with `env(safe-area-inset-bottom)`, shared `.floating-blur` (`backdrop-filter: blur(18px)`), outline inactive icons, expanded active capsule with label, and detached floating `+` action button.
- **New Screens**:
  - `S02` **Year Overview** (12-month mini-grids with palette dots and click-to-jump).
  - `S04` **Holidays & Long Weekends** with switchable **`ID` / `MY` / `SG`** regions (Indonesia 2027 exact 18 National Holidays + 8 Cuti Bersama).
  - **`Catatan Penting Hari Islam` Card** on `S01` surfacing 4 Bulan Haram, Sidang Isbat badges, Ayyamul Bidh, Monday–Thursday fasting counts, Arafah, Asyura, Syawal, and Tasyrik prohibitions.
- **Offline Bundled Fonts**: `Plus Jakarta Sans` and `DM Sans` `.woff2` bundled locally under `public/fonts/` with zero CDN dependency.
- **Upgraded Event Editor (`S05`) & Calculators (`S06`)**: Create/Edit mode, non-empty validation, emoji/accent selector, accessible `confirmDelete` modal, Light & Dark Canvas PNG card exports, **Age Calculator**, and **Cek Weton & Kecocokan Neptu**.
- **Settings (`S08`) & Embedded Theme/Icon Studio (`S07`)**: Holiday region switcher, morning daily summary notification toggle, embedded 14-palette theme & adaptive launcher icon studio, displaying `versionName` only (`0.0.1-alpha`).
- **Android 17 Native Companion (`android-native/`)**: Room/SQLite event DB, `WorkManager` daily summary worker + `AlarmManager` exact reminders, Jetpack Glance Home & Lock Screen widgets, 14 `<activity-alias>` launcher icons, safe R8/ProGuard rules, and `versionCode = 2`.
- **Automated QA Tests**: Added WCAG 2.1 AA contrast validation across all 14 palettes (Light & Dark), SKB 18+8 verification, MY/SG region check, offline font check, zero duplicate HTML ID scan, and `VERSIONING.md` / `versionCode` UI-hidden verification.
