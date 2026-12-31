# Changelog

All notable changes to **Tanggalan (`com.tanggalan.fsw`)** will be documented in this file.

## [1.0.0] - 2026-12-31

### Added
- **Material 3 Expressive UI & Dynamic Color Engine**: 6 global theme modes (`Nusantara`, `Material You`, `Harmoni Tropis`, `Monokrom Zen`, `Pastel Ringan`, `Burgundy`), layered hue-derived dark mode, `Plus Jakarta Sans` + `DM Sans` typography with tabular numerals, and rounded-square squircle date cells.
- **14 Adaptive Palettes & Master Launcher Icons**: Exact `rx="280"` squircle master SVG vector, Android 17 `<monochrome>` cutout mask layer, adaptive mask shape switcher (`Squircle`, `Circle`, `Rounded`), 60% safe-zone guide, SVG downloads, and live browser favicon sync.
- **3-Month Virtualized Swipeable Pager**: Only previous, current, and next months are mounted at once with pure CSS layout rules, `contain: layout style paint`, and tactile micro-haptics.
- **Indonesian Holidays & Cuti Bersama 2027 (SKB 3 Menteri)**: Complete 2027 national holidays and collective leave dates plus automatic long weekend and bridge leave recommendations.
- **Complete Hijri Calendar**: `Kemenag RI` (default), `KHGT / Muhammadiyah`, `Urfi`, `Aboge`, and `Asapon` methods, manual `±1 / ±2` day offset, sunset (Maghrib) rollover toggle, *sidang isbat* markers, 4 Sacred Months, automated Islamic events, sunnah fasting tags, and Hari Tasyrik restrictions.
- **Complete Javanese Calendar**: Daily `Pasaran`, `Neptu Hari` / `Neptu Weton`, `12 Sasi` with cultural notes, `Windu`, `30 Wuku`, `Wewaran`, `Pancasuda`, and `Pranata Mangsa`.
- **Productivity & Calculators**: Day Detail panel/bottom sheet with Shio, Zodiac, ISO week, day-of-year, and days remaining; Date Difference, Add/Subtract Days, Working Days (with Saturday/Sunday/Holiday/Cuti exclusions), and Selamatan Memorial Calculator (3 to 1000 days).
- **Offline Events & Exports**: Local `localStorage` debounced persistence, **Selapan (35-day)** repeat support, offline natural-language quick add, drag-and-drop rescheduling, `.ics` import/export, and 1080×1350 WhatsApp PNG summary card export.
- **Localization & Adaptive Shell**: Flag-free regional-first language selector (`Basa Jawa`, `Bahasa Indonesia`, `English`), checklist-free borderless selection UI, adaptive desktop split ratios (`50:50`, `70:30`, `90:10`), keyboard shortcuts, and PWA `autoUpdate` service worker with install prompt.
- **Automated Verification**: Added `tests/calendar.test.ts` validating holidays, Hijri Kemenag alignment, Javanese Weton, 14 palettes/icons, calculators, Selapan recurrence, and natural-language parsing.
