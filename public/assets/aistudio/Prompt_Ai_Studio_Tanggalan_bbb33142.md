# Tanggalan (`com.tanggalan.fsw`) — Technical Build Specification for Google AI Studio

Build **Tanggalan**, an offline-first, zero-lag Android 17 (API 37) Material 3 Expressive calendar app with dynamic monthly themes, complete Gregorian / Javanese / Hijri calendars, tactile micro-haptics, and a dynamic 14-color launcher icon pack.

- **App Name:** `Tanggalan`
- **Application ID / Package Name:** `com.tanggalan.fsw`
- **Official Tagline:** `Every Month, a New Mood. Every Day, Connected.`
- **Official Google Play Short Description (English):** `Dynamic Material 3 calendar with monthly themes, Hijri, Javanese & holidays.`
- **Reference Blueprint (Google Drive):** `https://drive.google.com/file/d/1pI7J9wNZv5ed1e9xDN__tzvW6wOrtNJc/view?usp=drivesdk` (`Konsep Aplikasi Tanggalan.md`)
- **Reference Asset Folder (Google Drive):** `https://drive.google.com/drive/folders/1-IJFrAQ9mYR6RW0nO7N0XwgaHB61UPvh`

> Note: Since AI Studio cannot extract `.zip` archives directly, all exact SVG vector paths, `<monochrome>` cutout masks, and all 14 HEX palettes are embedded verbatim in Section 3 below.

---

## 1. Visual Design System & Locked UI Rules

1. **Android 17 (API 37) Material 3 Expressive & Flat UI:**
   - Implement full **Dynamic Color** (`dynamicLightColorScheme` / `dynamicDarkColorScheme` + Android 17 Custom Hues), **layered dark mode** (never flat pure black; derived from monthly seed hue), **edge-to-edge layout**, **Predictive Back**, **spring-physics motion (`MotionScheme`)**, and **adaptive large-screen / foldable / desktop windowing**.
   - **Typography:** Display font `Plus Jakarta Sans` (ExtraBold/Bold) with tabular numerals for dates; body/UI font `DM Sans` or `Inter`. Include an expressive large month numeral (`01`–`12`), full-rounded month name pill with palette-tinted subtle shadow, segmented accent bar (`Secondary`–`Container`–`Tertiary`), and subtle tonal year watermark.
   - **Rounded-Square Date Cells:** Proportionate squircle cells (never tall stretched rectangles) on a clean borderless tonal grid. Sundays and public holidays render with bold holiday ink on a soft tonal chip.
   - **Single-Line Compact Cell Labels:** Render Hijri–Pasaran in one crisp line without an `"H"` suffix (e.g., `17 Wage`).
   - **Checklist-Free, Borderless Selection States:** NEVER render checkmark/checklist icons (`centang`) or thin borders on active menu items, layer toggles, calculation-method selectors, language pickers, or toast popups. Use clean flat tonal pill fills only.
   - **Flag-Free Language Selector:** Order regional languages above national languages (`Basa Jawa`, `Bahasa Indonesia`, `English`) with **zero country flags**.
   - **Card-Menu Layout:** Organize settings, theme selection, calculators, and daily info inside clean Flat UI tonal card grids (`2×2` where appropriate).

2. **Zero-Lag 60/120Hz Performance & Capacitor/WebView Parity Rules:**
   - Enforce zero main-thread blocking (run Hijri/Javanese conversion & DB queries off main thread / memoized workers).
   - **Blur Discipline:** Apply frosted-glass / `backdrop-filter: blur(...)` **ONLY** on sticky headers, floating navigation/toolbars (`HorizontalFloatingToolbar` / `FlexibleBottomAppBar`), and modals/sheets. **NEVER** apply blur to individual scrolling cards or date cells (use `contain: layout style paint` instead).
   - Synchronize shape-morph and container resize transitions at `~300ms` to prevent visual tearing; animate monthly theme color shifts smoothly (`~350–400ms`, zero flicker).
   - **Offline APK Pure CSS Parity:** Write all critical layout sizing, positioning, and visibility rules in pure CSS inside `<style>` (do not rely on arbitrary Tailwind JIT classes like `pt-[62px]` or `bottom-[calc(...)]`). Use `.is-hidden { display: none !important; }` for toggled controls. Debounce `localStorage` / IndexedDB writes and use CSS `transform` instead of layout thrashing.
   - **Pre-Load Cap:** Keep only 3 active months mounted in the horizontal pager (previous, current, next) to stay well within Android 17 App Memory Limits.
   - **R8 Release Safety (Capacitor Android):** Configure `android.enableR8.fullMode=false`, `isShrinkResources=false`, and explicit ProGuard `-keep` rules for `com.getcapacitor.**`, `androidx.work.**`, and `androidx.startup.Initializer`.
   - **Autonomous Updates:** Target latest stable SDK/BOM/Gradle versions; wire Play In-App Updates (flexible silent flow) + `WorkManager` periodic sync (or Service Worker `autoUpdate` silent refresh on PWA).

3. **Tactile Feel Touch & Micro-Haptics:**
   - Date cell tap: `SegmentTick` / `CLOCK_TICK` + micro-press scale `1.0 → 0.94 → 1.0`.
   - Month swipe snap: `SegmentFrequentTick`.
   - Save event / switch global theme: `CONFIRM`.
   - Long-press & drag event to reschedule: `LONG_PRESS` + `GESTURE_THRESHOLD_ACTIVATE`.

---

## 2. Global Theme Engine & 14 Color Palettes

Switching Global Themes (`Nusantara`, `Material You`, `Harmoni Tropis`, `Monokrom Zen`, `Pastel Ringan`, or `Burgundy`) dynamically updates `primary`, `primaryContainer`, `secondary`, `tertiary`, `surface`, `onSurface`, subtle `2×2` pastel regional motif tiles, and syncs the app's launcher icon dynamically.

| Code | Palette / Month | Primary | Primary Container | Secondary | Tertiary | Surface | On Surface | Subtle 2×2 Flat UI Regional Motifs (`Nusantara`) |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `00` | Default Teal | `#006A6A` | `#CCF4F3` | `#D97706` | `#F59E0B` | `#F2FBFB` | `#0E1F24` | Neutral global geometric accent |
| `01` | Jan · Jawa Timur / Malang | `#1E40AF` | `#DBEAFE` | `#F59E0B` | `#0EA5E9` | `#F4F7FF` | `#111827` | Topeng Malangan, Gunung Bromo, Tugu Malang, Apel |
| `02` | Feb · Sumatera Barat | `#9F1239` | `#FFE4E6` | `#CA8A04` | `#BE123C` | `#FFF5F6` | `#1F1215` | Rumah Gadang, Songket Minang, Jam Gadang, Pucuk Rebung |
| `03` | Mar · Bali | `#0F766E` | `#CCFBF1` | `#EA580C` | `#D97706` | `#F2FBF9` | `#10201E` | Candi Bentar, Canang Sari, Ombak, Awan Barong |
| `04` | Apr · Jawa Tengah & DIY | `#78350F` | `#FEF3C7` | `#B45309` | `#0D9488` | `#FCF8F2` | `#231910` | Candi Borobudur, Batik Kawung/Parang, Gunungan Wayang |
| `05` | Mei · Kalimantan / Dayak | `#166534` | `#DCFCE7` | `#DC2626` | `#EAB308` | `#F3FAF5` | `#122017` | Perisai Talawang, Motif Aso, Rumah Betang, Enggang |
| `06` | Jun · DKI Jakarta / Betawi | `#C2410C` | `#FFEDD5` | `#0284C7` | `#FACC15` | `#FFF7F2` | `#24140D` | Monas, Ondel-ondel Flat UI, Gigi Balang |
| `07` | Jul · Sulawesi Selatan | `#1D4ED8` | `#DBEAFE` | `#B91C1C` | `#D97706` | `#F3F6FF` | `#111827` | Kapal Phinisi, Rumah Tongkonan, Ombak Makassar |
| `08` | Agu · Kemerdekaan RI | `#B91C1C` | `#FEE2E2` | `#E11D48` | `#F59E0B` | `#FFF5F5` | `#1F1111` | Merah Putih dinamis, Garuda Pancasila, Peta Indonesia |
| `09` | Sep · NTT | `#92400E` | `#FEF3C7` | `#1E3A8A` | `#D97706` | `#FDF7F0` | `#22180E` | Tenun Ikat Sumba, Komodo, Bukit Padar, Mbaru Niang |
| `10` | Okt · Sumut & Aceh | `#4C1D95` | `#EDE9FE` | `#BE123C` | `#D97706` | `#F7F4FF` | `#1A1226` | Rumah Bolon Batak, Ulos, Danau Toba, Tari Saman |
| `11` | Nov · Maluku | `#0E7490` | `#CFFAFE` | `#9A3412` | `#15803D` | `#F2FAFC` | `#0E1F24` | Cengkih & Pala, Pantai Ora, Perahu Kora-kora, Tifa |
| `12` | Des · Papua | `#065F46` | `#D1FAE5` | `#D97706` | `#BE123C` | `#F2FAF6` | `#0E1F18` | Cenderawasih, Rumah Honai, Tifa, Jayawijaya |
| `13` | Extra · Burgundy | `#800020` | `#FCE4EC` | `#B45309` | `#D97706` | `#FDF2F5` | `#1F0A10` | Minimalist editorial geometric accent |

---

## 3. Master Launcher Icon Vector (`rx=280` Full Squircle) & Dynamic Switching

Generate all 14 adaptive launcher icon variants dynamically from this exact **transparent background** SVG master (substitute `{surface}`, `{container}`, `{primary}`, `{dot1}`, `{dot2}`, `{dot3}` using the table above; for variant `00` use `dot1=#0F766E`, `dot2=#D97706`, `dot3=#F59E0B`; for variants `01`–`13` use `dot1={primary}`, `dot2={secondary}`, `dot3={tertiary}`):

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect x="112" y="112" width="800" height="800" rx="280" ry="280" fill="{surface}"/>
  <rect x="240" y="212" width="544" height="112" rx="56" ry="56" fill="{container}"/>
  <g fill="none" stroke="{primary}" stroke-width="64" stroke-linecap="round" stroke-linejoin="round">
    <path d="M342 478 L420 424 L420 648"/>
    <path d="M520 424 L682 424 L574 648"/>
  </g>
  <rect x="336" y="742" width="108" height="64" rx="32" ry="32" fill="{dot1}"/>
  <circle cx="516" cy="774" r="32" fill="{dot2}"/>
  <circle cx="628" cy="774" r="32" fill="{dot3}"/>
</svg>
```

**`<monochrome>` Android 17 Themed Icon Layer:**

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <mask id="cutouts">
      <rect width="1024" height="1024" fill="#FFFFFF"/>
      <rect x="240" y="212" width="544" height="112" rx="56" ry="56" fill="#000000"/>
      <g fill="none" stroke="#000000" stroke-width="64" stroke-linecap="round" stroke-linejoin="round">
        <path d="M342 478 L420 424 L420 648"/>
        <path d="M520 424 L682 424 L574 648"/>
      </g>
      <rect x="336" y="742" width="108" height="64" rx="32" ry="32" fill="#000000"/>
      <circle cx="516" cy="774" r="32" fill="#000000"/>
      <circle cx="628" cy="774" r="32" fill="#000000"/>
    </mask>
  </defs>
  <rect x="112" y="112" width="800" height="800" rx="280" ry="280" fill="#FFFFFF" mask="url(#cutouts)"/>
</svg>
```

- Implement `<activity-alias>` entries in `AndroidManifest.xml` for all 14 icons so the launcher icon dynamically follows the selected Global Theme (or current month in `Nusantara`) via `PackageManager.setComponentEnabledSetting()`.
- Keep all foreground artwork within the **58%–62% Android Adaptive Icon safe zone**.

---

## 4. Core Calendar Features (100% Offline-First)

1. **Indonesian National Holidays & Collective Leave 2027 (SKB 3 Menteri No. 1205/2026, No. 3/2026, No. 2/2026):**
   - **Jan:** `1 Jan` (Tahun Baru Masehi), `5 Jan` (Isra Mikraj 1448 H)
   - **Feb:** `6 Feb` (Imlek 2578) · *Cuti: `5 Feb`*
   - **Mar:** `8 Mar` (Nyepi 1949), `10–11 Mar` (Idul Fitri 1448 H), `26 Mar` (Wafat Yesus Kristus), `28 Mar` (Paskah) · *Cuti: `9, 12, 15, 25 Mar`*
   - **Mei:** `1 Mei` (Hari Buruh), `6 Mei` (Kenaikan Yesus Kristus), `17 Mei` (Idul Adha 1448 H), `20 Mei` (Waisak 2571 BE) · *Cuti: `18, 19 Mei`*
   - **Jun:** `1 Jun` (Hari Lahir Pancasila), `6 Jun` (1 Muharam 1449 H)
   - **Agu:** `15 Agu` (Maulid Nabi SAW), `17 Agu` (Proklamasi Kemerdekaan RI)
   - **Des:** `25 Des` (Natal), `26 Des` (Isra Mikraj 1449 H) · *Cuti: `24 Des`*
   - Include automatic **Long Weekend Recommendations** across the full year.

2. **Complete Hijri Calendar:**
   - Default method: **Kemenag RI**; switchable to **KHGT / Muhammadiyah**, **Urfi**, **Aboge**, **Asapon**, with manual **±1 / ±2 day** offset.
   - Markers for dates awaiting *sidang isbat* (Ramadan, 1 Syawwal, 10 Dzulhijjah), **4 Sacred Months (Bulan Haram)**: Muharram, Rajab, Dzulqa'dah, Dzulhijjah.
   - Automated events & sunnah fasting tags: Hijri New Year, Tasu'a & Asyura (9–10 Muharram), Maulid Nabi (12 Rabi'ul Awwal), Isra' Mi'raj (27 Rajab), Nisfu Sya'ban (15 Sya'ban), Ramadan start, Nuzulul Qur'an (17 Ramadan), last 10 nights, Idul Fitri, Syawal 6 days, Tarwiyah & Arafah (8–9 Dzulhijjah), Idul Adha, Hari Tasyrik (11–13 Dzulhijjah — fasting prohibited), **Ayyamul Bidh** (13–15 monthly), **Monday–Thursday** fasting, and optional **sunset (Maghrib) day rollover**.

3. **Complete Javanese Calendar:**
   - Daily **Pasaran** (`Legi 5`, `Pahing 9`, `Pon 7`, `Wage 4`, `Kliwon 8`), **Neptu Hari** (`Minggu 5`, `Senin 4`, `Selasa 3`, `Rabu 7`, `Kamis 8`, `Jumat 6`, `Sabtu 9`), and total **Neptu Weton**.
   - **12 Sasi** (`Sura` to `Besar`) with cultural notes (*Malam 1 Sura, Sekaten/Grebeg Mulud, Nyadran/Ruwahan, Selikuran/Padusan, Grebeg Sawal, Grebeg Besar*), **Windu** (`Alip–Jimakir`), **30 Wuku** (*Pawukon*), **Wewaran**, **Pancasuda**, and **Pranata Mangsa** (agricultural seasons & natural signs).
   - Repeat reminders every **selapan (35 days)** + memorial/selamatan calculator (3, 7, 40, 100, *pendhak pisan*, *pendhak pindo*, 1000 days).

4. **Day Detail Sheet, Calculators & Productivity:**
   - Day detail shows Gregorian, Hijri, Javanese, Weton/Neptu, **Shio**, **Zodiac**, week number, day-of-year, and remaining days until year end.
   - **Date Calculator:** Difference between two dates, add/subtract days, and working-day count with configurable Saturday/Sunday/Cuti Bersama exclusions.
   - Local events & reminders (zero required login), morning daily summary notification, natural-language quick add, Google Calendar / `CalendarContract` sync, `.ics` import/export, and PNG summary card export for WhatsApp.

5. **Full Android 17 System Integrations:**
   - Live Updates (`Metric Style`) countdown notifications, Home & Lock Screen widget editor support, quick-access **App Bubbles**, adaptive split-window / Desktop Mode ratios (`50:50`, `70:30`, `90:10`), keyboard/mouse/touchpad shortcuts, `Continue On / Handoff`, time-zone change notifications, and **AppFunctions (on-device AI MCP)**.

---

## 5. Verification, Documentation & Release Requirements

Before completing implementation, execute every step below:
1. Run full automated checks: `npm run lint`, `npm run test`, and `npm run build` (verify zero TypeScript, CSS, or bundle errors; verify pure CSS fallback parity without CDN Tailwind).
2. Update `README.md` and `CHANGELOG.md` with complete **Tanggalan (`com.tanggalan.fsw`)** architecture, 14-palette table, icon switching setup, and build instructions.
3. Verify all 14 dynamic launcher icons + `<monochrome>` layer render sharply inside the 60% safe zone with zero clipping in circle/squircle masks.
4. Commit and push all changes cleanly to GitHub.
5. Build and publish the signed Android **APK release** (`com.tanggalan.fsw`) with safe R8 configuration and verify smooth 60/120Hz scrolling across all 12 months.
