import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getHolidaysForDate, getHolidaysForYear, getLongWeekends } from '../src/data/holidays';
import { PALETTES, buildCssVariables } from '../src/data/palettes';
import {
  calculateSelamatan,
  countWorkingDays,
  diffDays,
  getDaySummary,
} from '../src/lib/calendarMath';
import {
  buildInviteIcs,
  calendarMeta,
  eventColor,
  eventOnColor,
  getEventsForDate,
  groupTrashByDaysRemaining,
  inviteeEmails,
  isEventOccurrenceStart,
  occurrenceStartForDate,
  mergeImportedEvents,
  migrateStoredCalendars,
  migrateStoredEvents,
  parseIcsEvents,
  parseNaturalLanguageEvent,
  parseStoredEvents,
  purgeExpiredTrash,
  setCalendarRegistry,
  splitOccurrenceEdit,
  stampEventForSave,
  trashDaysRemaining,
  withOccurrenceException,
  DEFAULT_CALENDARS,
} from '../src/lib/events';
import {
  attachmentRejectReason,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_EVENT,
} from '../src/lib/attachments';
import { MELAR, rubberBandCollapse, settleCollapseTarget, stretchProgress } from '../src/lib/collapse';
import { buildLauncherIconSvgString, buildMonochromeIconSvgString } from '../src/lib/icons';
import {
  SQLITE_SCHEMA,
  ensureCalendarsForEvents,
  normalizeSnapshot,
  snapshotChecksum,
  verifySnapshot,
} from '../src/lib/sqliteStore';
import {
  buildForecastUrl,
  buildGeocodingUrl,
  isCacheFresh,
  parseForecast,
  parseGeocodingResults,
  weatherCodeLabel,
  weatherIconKind,
} from '../src/lib/weather';

function luminance(hex: string): number {
  const c = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('Indonesian National Holidays 2027 (SKB 3 Menteri: 18 National + 8 Cuti) + MY/SG', () => {
  const id2027 = getHolidaysForYear(2027, 'ID');
  assert.equal(id2027.filter((h) => h.type === 'national').length, 18);
  assert.equal(id2027.filter((h) => h.type === 'cuti').length, 8);
  assert.equal(getHolidaysForDate('2027-01-01', 'ID')[0].name, 'Tahun Baru Masehi');
  assert.equal(getHolidaysForDate('2027-03-10', 'ID')[0].name, 'Hari Raya Idul Fitri 1448 H');
  assert.equal(getHolidaysForDate('2027-05-17', 'ID')[0].name, 'Hari Raya Idul Adha 1448 H');
  assert.ok(getLongWeekends(2027, 'ID').length >= 5);
  assert.ok(getHolidaysForYear(2027, 'MY').length >= 10);
  assert.ok(getHolidaysForYear(2027, 'SG').length >= 10);
});

test('Hijri Kemenag RI alignment for 2027 key dates', () => {
  const isra = getDaySummary(new Date(2027, 0, 5), 'kemenag');
  assert.equal(isra.hijri.day, 27);
  assert.equal(isra.hijri.month, 7);
  assert.equal(isra.hijri.year, 1448);

  const fitri = getDaySummary(new Date(2027, 2, 10), 'kemenag');
  assert.equal(fitri.hijri.day, 1);
  assert.equal(fitri.hijri.month, 10);
  assert.equal(fitri.hijri.isSidangIsbat, true);
  assert.equal(fitri.hijri.isFastingProhibited, true);

  const muharram = getDaySummary(new Date(2027, 5, 6), 'kemenag');
  assert.equal(muharram.hijri.day, 1);
  assert.equal(muharram.hijri.month, 1);
  assert.equal(muharram.hijri.year, 1449);
  assert.equal(muharram.hijri.isSacredMonth, true);
});

test('Javanese Pasaran, Weton, Neptu & compact cell label format', () => {
  const ri45 = getDaySummary(new Date(1945, 7, 17), 'kemenag');
  assert.equal(ri45.javanese.weton, 'Jumat Legi');
  assert.equal(ri45.javanese.neptuTotal, 6 + 5);
  assert.ok(!ri45.compactCellLabel.includes(' H'));
  assert.match(ri45.compactCellLabel, /^\d+ (Legi|Pahing|Pon|Wage|Kliwon)$/);
});

test('All 14 Dynamic palettes pass WCAG 2.1 AA contrast (Light & Dark mode)', () => {
  assert.equal(PALETTES.length, 14);
  for (const p of PALETTES) {
    for (const isDark of [false, true]) {
      const vars = buildCssVariables(p, isDark);
      const bodyRatio = contrastRatio(vars['--t-on-surface'], vars['--t-surface']);
      assert.ok(
        bodyRatio >= 4.5,
        `Palette ${p.code} (${isDark ? 'dark' : 'light'}) onSurface/surface contrast ${bodyRatio.toFixed(2)} < 4.5`
      );
      const primaryBtnRatio = contrastRatio(vars['--t-on-primary'], vars['--t-primary']);
      assert.ok(
        primaryBtnRatio >= 4.5,
        `Palette ${p.code} (${isDark ? 'dark' : 'light'}) onPrimary/primary contrast ${primaryBtnRatio.toFixed(2)} < 4.5`
      );
    }
    const svg = buildLauncherIconSvgString(p);
    assert.ok(svg.includes('rx="280"'));
  }
  const mono = buildMonochromeIconSvgString('#FFFFFF');
  assert.ok(mono.includes('id="cutouts"'));
});

test('Calculators, Selapan 35-day repeat, and Natural Language Quick Add', () => {
  assert.equal(diffDays(new Date(2027, 0, 1), new Date(2027, 0, 36)), 35);
  const work = countWorkingDays(new Date(2027, 0, 1), new Date(2027, 0, 10), true, true, true, true);
  assert.equal(work.totalCalendarDays, 10);
  assert.ok(work.workingDays < 10);

  const selamatan = calculateSelamatan(new Date(2027, 0, 1), 'kemenag');
  assert.equal(selamatan.length, 8);
  assert.equal(selamatan[7].offsetDays, 1000);

  const evs = [
    {
      id: 'sel-1',
      title: 'Selapanan',
      date: '2027-01-01',
      category: 'tradition' as const,
      repeat: 'selapan' as const,
    },
  ];
  assert.equal(getEventsForDate(evs, '2027-02-05').length, 1);
  assert.equal(getEventsForDate(evs, '2027-02-06').length, 0);

  const parsed = parseNaturalLanguageEvent('Selamatan besok 19:30 #tradisi selapan', new Date(2027, 0, 1));
  assert.equal(parsed.date, '2027-01-02');
  assert.equal(parsed.time, '19:30');
  assert.equal(parsed.category, 'tradition');
  assert.equal(parsed.repeat, 'selapan');
});

test('Offline local fonts bundled & zero duplicate static HTML IDs', () => {
  assert.ok(fs.existsSync(path.resolve('public/fonts/plus-jakarta-sans-latin.woff2')));
  assert.ok(fs.existsSync(path.resolve('public/fonts/dm-sans-latin.woff2')));

  const srcDir = path.resolve('src');
  const seenIds = new Map<string, string>();
  const scan = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scan(full);
      else if (entry.name.endsWith('.tsx')) {
        const content = fs.readFileSync(full, 'utf8');
        const matches = content.matchAll(/\bid="([^"{]+)"/g);
        for (const m of matches) {
          const id = m[1];
          assert.ok(
            !seenIds.has(id),
            `Duplicate HTML id="${id}" found in ${full} and ${seenIds.get(id)}`
          );
          seenIds.set(id, full);
        }
      }
    }
  };
  scan(srcDir);
});

test('Locked VERSIONING.md compliance & versionCode hidden in UI', () => {
  const versioningDoc = fs.readFileSync(path.resolve('VERSIONING.md'), 'utf8');
  assert.ok(versioningDoc.includes('0.0.1-alpha'));
  assert.ok(versioningDoc.includes('0..10 rollover'));

  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
  assert.equal(pkg.version, '0.2.6-beta');

  const gradle = fs.readFileSync(path.resolve('android-native/app/build.gradle.kts'), 'utf8');
  assert.ok(gradle.includes('versionName = "0.2.6-beta"'));
  assert.ok(gradle.includes('versionCode = 29'));

  const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsView.tsx'), 'utf8');
  const appVersionSrc = fs.readFileSync(path.resolve('src/lib/appVersion.ts'), 'utf8');
  assert.ok(appVersionSrc.includes("export const APP_VERSION_NAME = '0.2.6-beta'"));
  assert.ok(settingsSrc.includes('APP_VERSION_NAME'));
  // Ensure JSX never renders a versionCode literal value
  assert.ok(!settingsSrc.match(/versionCode\s*[:=]\s*\d+/));
  // Ensure Sesi 10 manual holiday/city UI removals stay removed
  assert.ok(!settingsSrc.includes('Nama kota, mis. Malang'));
  assert.ok(!settingsSrc.includes('Cari kota'));
  // Ensure Sesi 12 Tentang Tanggalan subpage replaces Check Update & removes showMoreApp accordion
  assert.ok(settingsSrc.includes('Tentang Tanggalan'));
  assert.ok(!settingsSrc.includes('showMoreApp'));
  assert.ok(!settingsSrc.includes('Detail penyimpanan & riwayat versi'));
  assert.ok(!settingsSrc.match(/>\s*Cek Pembaruan Sekarang\s*</));
  const workflowSrc = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  assert.ok(workflowSrc.includes('android.permission.ACCESS_COARSE_LOCATION'));
  assert.ok(workflowSrc.includes('android.permission.ACCESS_FINE_LOCATION'));
  assert.ok(workflowSrc.includes('android.permission.POST_NOTIFICATIONS'));
  assert.ok(workflowSrc.includes('android.permission.REQUEST_INSTALL_PACKAGES'));
  assert.ok(workflowSrc.includes('scripts/generate-daily-palette-icons.py'));
  assert.ok(workflowSrc.includes('assert len(aliases) == 434'));
  assert.ok(workflowSrc.includes('assert enabled == [".DayIcon_00_01"]'));
  assert.ok(workflowSrc.includes('.widgets.DateIconWidgetReceiver'));
  assert.ok(!workflowSrc.includes('f".LauncherIcon{cc}"'));

  // Ensure Sesi 11 in-app update progress banner is removed & Sesi 12 toast/drawer/swipe guards
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(!appSrc.includes('t-update-banner'));
  assert.ok(appSrc.includes("activeTab !== 'settings'"));
  assert.ok(appSrc.includes('has-floating-bar'));
  assert.ok(appSrc.includes('no-floating-bar'));
  assert.ok(appSrc.includes('is-gpu-agenda'));

  const drawerSrc = fs.readFileSync(path.resolve('src/components/AppDrawer.tsx'), 'utf8');
  assert.ok(drawerSrc.includes('t-drawer-redesign'));
  assert.ok(drawerSrc.includes('t-drawer-scrim'));
  assert.ok(drawerSrc.includes('pendingProgressRef'));
  assert.ok(drawerSrc.includes('snapTo'));
  assert.ok(drawerSrc.includes('transitionend'));
  assert.ok(!drawerSrc.includes('t-drawer-sep'));
  assert.ok(!drawerSrc.match(/>\s*Tanggalan\s*</));
  assert.ok(!drawerSrc.match(/>\s*Tema & Ikon\s*</));
  assert.ok(!drawerSrc.match(/>\s*Pengaturan\s*</));

  assert.ok(appSrc.includes('t-drawer-edge-strip'));
  assert.ok(appSrc.includes('snapTo('));
  assert.ok(appSrc.includes('--t-vp-h'));
  assert.ok(appSrc.includes('--t-row-y-'));
  assert.ok(appSrc.includes('--t-pill-op'));

  const collapseSrc = fs.readFileSync(path.resolve('src/lib/collapse.ts'), 'utf8');
  assert.ok(!collapseSrc.includes('window.scrollBy('));
  assert.ok(collapseSrc.includes('passive: false'));
  assert.ok(collapseSrc.includes('0.032'));

  const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('.t-drawer-edge-strip'));
  assert.ok(cssSrc.includes('.t-drawer-scrim'));
  assert.ok(cssSrc.includes('.t-drawer-scroll.is-drawer-moving'));
  assert.ok(!cssSrc.includes('will-change: clip-path'));
  assert.ok(!cssSrc.includes('@keyframes tDrawerIn'));
  assert.match(cssSrc, /\.t-month-card\.is-gpu-rows\s*\{[^}]*touch-action:\s*none/);

  const gridSrc = fs.readFileSync(path.resolve('src/components/CalendarGrid.tsx'), 'utf8');
  assert.ok(gridSrc.includes('GRID_ROW_HEIGHT = 52'));
  assert.ok(gridSrc.includes('GRID_COLLAPSE_SHIFT = GRID_ROW_PITCH * 5'));
  assert.ok(gridSrc.includes('t-week-row'));
  assert.ok(!gridSrc.includes('clipPath'));
  assert.ok(!gridSrc.includes('is-stretched'));

  const htmlSrc = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(htmlSrc.includes('tanggalan_prefs_v2'));
  assert.ok(workflowSrc.includes('hardwareAccelerated'));

  // Verify Tanggalan Android adaptive, monochrome, splash, widgets, palette, generator & 31 base daily icons
  for (const rel of [
    'scripts/generate-daily-palette-icons.py',
    'android-native/app/src/main/res/values/ic_launcher_background.xml',
    'android-native/app/src/main/res/values/colors_palette_icons.xml',
    'android-native/app/src/main/res/values/strings_widgets.xml',
    'android-native/app/src/main/res/drawable/ic_launcher_foreground.xml',
    'android-native/app/src/main/res/drawable/ic_launcher_monochrome.xml',
    'android-native/app/src/main/res/drawable/ic_launcher_background.png',
    'android-native/app/src/main/res/drawable/splash.xml',
    'android-native/app/src/main/res/drawable/widget_bg_rounded.xml',
    'android-native/app/src/main/res/layout/widget_monthly_calendar.xml',
    'android-native/app/src/main/res/layout/widget_countdown.xml',
    'android-native/app/src/main/res/layout/widget_date_icon.xml',
    'android-native/app/src/main/res/xml/monthly_calendar_widget_info.xml',
    'android-native/app/src/main/res/xml/countdown_widget_info.xml',
    'android-native/app/src/main/res/xml/date_icon_widget_info.xml',
    'android-native/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    'android-native/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    'android-native/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
    'android-native/app/src/main/res/mipmap-xxxhdpi/ic_launcher_background.png',
    'android-native/app/src/main/java/com/tanggalan/fsw/DynamicDateIconManager.kt',
    'android-native/app/src/main/java/com/tanggalan/fsw/DateIconReceiver.kt',
    'android-native/app/src/main/java/com/tanggalan/fsw/DateIconMidnightWorker.kt',
    'android-native/capacitor-java/com/tanggalan/fsw/widgets/WidgetPrefs.java',
    'android-native/capacitor-java/com/tanggalan/fsw/widgets/MonthlyCalendarWidgetReceiver.java',
    'android-native/capacitor-java/com/tanggalan/fsw/widgets/CountdownWidgetReceiver.java',
    'android-native/capacitor-java/com/tanggalan/fsw/widgets/DateIconWidgetReceiver.java',
  ]) {
    assert.ok(fs.existsSync(path.resolve(rel)), `Missing resource: ${rel}`);
  }
  for (let d = 1; d <= 31; d++) {
    const dd = String(d).padStart(2, '0');
    assert.ok(
      fs.existsSync(path.resolve(`android-native/app/src/main/res/drawable/ic_day_${dd}.xml`)),
      `Missing ic_day_${dd}.xml`
    );
    assert.ok(
      fs.existsSync(
        path.resolve(`android-native/app/src/main/res/mipmap-anydpi-v26/ic_launcher_day_${dd}.xml`)
      ),
      `Missing ic_launcher_day_${dd}.xml`
    );
  }
  for (let c = 0; c <= 13; c++) {
    const cc = String(c).padStart(2, '0');
    assert.ok(
      fs.existsSync(path.resolve(`android-native/app/src/main/res/drawable/ic_launcher_palette_${cc}.xml`)),
      `Missing ic_launcher_palette_${cc}.xml`
    );
    assert.ok(
      fs.existsSync(
        path.resolve(`android-native/app/src/main/res/mipmap-anydpi-v26/ic_launcher_palette_${cc}.xml`)
      ),
      `Missing mipmap ic_launcher_palette_${cc}.xml`
    );
  }
  const manifest = fs.readFileSync(
    path.resolve('android-native/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.equal((manifest.match(/<activity-alias/g) || []).length, 434);
  const enabledAliases = [...manifest.matchAll(/android:name="(\.DayIcon_\d{2}_\d{2})"[\s\S]*?android:enabled="(true|false)"/g)]
    .filter((m) => m[2] === 'true')
    .map((m) => m[1]);
  assert.deepEqual(enabledAliases, ['.DayIcon_00_01']);
  assert.ok(!manifest.includes('.LauncherIcon'));
  assert.ok(manifest.includes('.widgets.DateIconWidgetReceiver'));
  assert.ok(manifest.includes('.widgets.MonthlyCalendarWidgetReceiver'));
  assert.ok(manifest.includes('.widgets.CountdownWidgetReceiver'));
  assert.ok(manifest.includes('android:hardwareAccelerated="true"'));
  assert.ok(manifest.includes('android.permission.POST_NOTIFICATIONS'));
});

import { compareVersions, isNewerVersion, parseVersion, pickLatestRelease } from '../src/lib/updater';
import { pendingWhatsNew, markWhatsNewSeen } from '../src/lib/whatsnew';

test('Updater version comparison (alpha/beta/rc/stable scheme)', () => {
  assert.ok(compareVersions('0.0.2-alpha', '0.0.3-alpha') < 0);
  assert.ok(isNewerVersion('0.0.3-alpha', '0.0.2-alpha'));
  assert.ok(!isNewerVersion('0.0.2-alpha', '0.0.2-alpha'));
  assert.ok(!isNewerVersion('v0.0.2-alpha', '0.0.2-alpha'));
  // Channel transitions follow numeric progression of VERSIONING.md
  assert.ok(compareVersions('0.0.9-alpha', '0.1.0-beta') < 0);
  assert.ok(compareVersions('0.9.0-beta', '1.0.1-rc') < 0);
  assert.ok(compareVersions('1.0.9-rc', '1.1.0') < 0);
  // Suffix transitions at the same numeric version: alpha < beta < rc < stable
  assert.ok(compareVersions('1.1.0-alpha', '1.1.0-beta') < 0);
  assert.ok(compareVersions('1.1.0-beta', '1.1.0-rc') < 0);
  assert.ok(compareVersions('1.1.0-rc', '1.1.0') < 0);
  assert.equal(compareVersions('1.1.0-stable', '1.1.0'), 0);
  assert.ok(compareVersions('1.1.10', '1.2.0') < 0);
  // Unknown versions never trigger an update
  assert.equal(parseVersion('bukan-versi'), null);
  assert.ok(!isNewerVersion('bukan-versi', '0.0.2-alpha'));
});

test('Updater picks highest release with APK asset, ignoring drafts', () => {
  const picked = pickLatestRelease([
    {
      tag_name: 'v0.0.2-alpha',
      draft: false,
      body: 'lama',
      html_url: 'https://example.invalid/2',
      assets: [
        { name: 'Tanggalan-0.0.2-alpha.apk', browser_download_url: 'https://example.invalid/a.apk', size: 10 },
        { name: 'Tanggalan-0.0.2-alpha.apk.sha256', browser_download_url: 'https://example.invalid/a.sha256', size: 1 },
      ],
    },
    {
      tag_name: 'v0.0.4-alpha',
      draft: true,
      body: 'draft',
      html_url: 'https://example.invalid/4',
      assets: [
        { name: 'Tanggalan-0.0.4-alpha.apk', browser_download_url: 'https://example.invalid/d.apk', size: 10 },
      ],
    },
    {
      tag_name: 'v0.0.3-alpha',
      draft: false,
      body: 'baru',
      html_url: 'https://example.invalid/3',
      assets: [
        { name: 'Tanggalan-0.0.3-alpha.apk', browser_download_url: 'https://example.invalid/b.apk', size: 20 },
        { name: 'Tanggalan-0.0.3-alpha.apk.sha256', browser_download_url: 'https://example.invalid/b.sha256', size: 1 },
      ],
    },
  ]);
  assert.equal(picked?.version, '0.0.3-alpha');
  assert.equal(picked?.apkSize, 20);
  assert.equal(picked?.sha256Url, 'https://example.invalid/b.sha256');
});

import {
  groupReminders,
  groupSchedule,
  layoutTimedEvents,
  mondayOf,
  toggleReminderDone,
  weekDates,
} from '../src/lib/views';
import { formatDateKey } from '../src/data/holidays';
import type { CalendarEvent } from '../src/lib/events';

test('Minggu Senin-pertama dan layout blok timeline tumpang tindih', () => {
  // Jumat 1 Jan 2027 -> Senin 28 Des 2026
  assert.equal(formatDateKey(mondayOf(new Date(2027, 0, 1))), '2026-12-28');
  const week = weekDates(new Date(2027, 0, 1)).map(formatDateKey);
  assert.deepEqual(week, [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
  const ev = (id: string, time: string, endTime?: string): CalendarEvent => ({
    id, title: id, date: '2027-01-01', time, endTime, category: 'personal', repeat: 'none',
  });
  const blocks = layoutTimedEvents([ev('a', '09:00', '10:30'), ev('b', '09:30', '10:00'), ev('c', '11:00')]);
  assert.equal(blocks[0].lanes, 2);
  assert.notEqual(blocks[0].lane, blocks[1].lane);
  assert.equal(blocks[2].lanes, 1);
  assert.equal(blocks[2].endMin - blocks[2].startMin, 60);
});

test('Jadwal kelompok per hari dan Pengingat bucket + selesai persisten per kemunculan', () => {
  const events: CalendarEvent[] = [
    { id: 'e1', title: 'Hari ini', date: '2027-01-01', time: '09:00', category: 'work', repeat: 'none' },
    { id: 'e2', title: 'Besok', date: '2027-01-02', category: 'family', repeat: 'none' },
    { id: 'r1', title: 'Lewat', date: '2026-12-31', category: 'reminder', repeat: 'none' },
    { id: 'r2', title: 'Mingguan', date: '2027-01-01', time: '08:00', category: 'reminder', repeat: 'weekly' },
    { id: 'r3', title: 'Besok pagi', date: '2027-01-02', category: 'reminder', repeat: 'none' },
  ];
  const schedule = groupSchedule(events, '2027-01-01', 7);
  assert.deepEqual(schedule.map((g) => g.dateKey), ['2027-01-01', '2027-01-02', '2027-01-08']);
  const buckets = groupReminders(events, '2027-01-01');
  assert.deepEqual(buckets.overdue.map((o) => o.event.id), ['r1']);
  assert.deepEqual(buckets.today.map((o) => o.event.id), ['r2']);
  assert.deepEqual(buckets.tomorrow.map((o) => o.event.id), ['r3']);
  const toggled = toggleReminderDone(events[3], '2027-01-01');
  assert.deepEqual(toggled.completedDates, ['2027-01-01']);
  assert.equal(groupReminders([toggled], '2027-01-01').today[0].done, true);
  assert.deepEqual(toggleReminderDone(toggled, '2027-01-01').completedDates, []);
  // Data lama tanpa completedDates tetap terbaca.
  assert.equal(groupReminders([events[3]], '2027-01-01').today[0].done, false);
});

test('Apa yang Baru: sekali per versi, install pertama tenang', () => {
  const fakeStorage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    };
  };
  {
    const st = fakeStorage();
    const first = pendingWhatsNew('0.0.5-alpha', true, st);
    assert.ok(first && first.items.length > 0);
    markWhatsNewSeen('0.0.5-alpha', st);
    assert.equal(pendingWhatsNew('0.0.5-alpha', true, st), null);
  }
  {
    const st = fakeStorage();
    assert.equal(pendingWhatsNew('0.0.5-alpha', false, st), null);
    assert.equal(pendingWhatsNew('0.0.5-alpha', true, st), null);
  }
});

test('Sampah: retensi 30 hari, kelompok sisa hari, purge kedaluwarsa', () => {
  const now = new Date('2027-01-31T12:00:00');
  assert.equal(trashDaysRemaining('2027-01-31T12:00:00', now), 30);
  assert.equal(trashDaysRemaining('2027-01-30T12:00:00', now), 29);
  assert.equal(trashDaysRemaining('2027-01-01T12:00:00', now), 0);
  const mk = (id: string, deletedAt?: string): CalendarEvent => ({
    id, title: id, date: '2027-01-10', category: 'personal', repeat: 'none', deletedAt,
  });
  const events = [
    mk('aktif'),
    mk('baru', '2027-01-31T08:00:00'),
    mk('kemarin', '2027-01-30T08:00:00'),
    mk('kedaluwarsa', '2026-12-31T08:00:00'),
  ];
  const kept = purgeExpiredTrash(events, now).map((e) => e.id);
  assert.deepEqual(kept, ['aktif', 'baru', 'kemarin']);
  const groups = groupTrashByDaysRemaining(events.filter((e) => e.deletedAt), now);
  assert.deepEqual(groups.map((g) => g.daysRemaining), [30, 29, 0]);
});

test('Kelola kalender: registri dinamis nama/warna + fallback aman', () => {
  setCalendarRegistry([
    ...DEFAULT_CALENDARS.map((c) =>
      c.id === 'work' ? { ...c, label: 'Kantor', color: '#9B6DF5' } : c
    ),
    { id: 'cal-arisan', label: 'Arisan', color: '#F5824F' },
  ]);
  assert.equal(calendarMeta('work').label, 'Kantor');
  assert.equal(calendarMeta('work').solid, '#9B6DF5');
  assert.equal(calendarMeta('cal-arisan').label, 'Arisan');
  assert.equal(calendarMeta('tidak-ada').label, 'Pribadi');
  setCalendarRegistry(DEFAULT_CALENDARS);
  assert.equal(calendarMeta('work').label, 'Kerja');
});

test('Animasi melar: menetap setelah ambang, tarikan kecil kembali normal', () => {
  assert.equal(settleCollapseTarget(MELAR, 0), MELAR);
  assert.equal(settleCollapseTarget(-0.3, 0), MELAR); // melewati ambang 34%
  assert.equal(settleCollapseTarget(-0.1, 0), 0); // di bawah ambang: balik normal
  assert.equal(settleCollapseTarget(-0.1, -2), MELAR); // flick ke bawah: melar
  assert.equal(settleCollapseTarget(0.6, 0), 1);
  assert.equal(settleCollapseTarget(0.2, 0), 0);
  // Sesi 13 hysteresis: from week (1) pulling down > 36px or vel < -0.35 returns to month (0);
  // from month (0) pulling up > 36px or vel > 0.35 collapses to week (1).
  assert.equal(settleCollapseTarget(0.84, 0, 1), 0);
  assert.equal(settleCollapseTarget(0.95, -0.4, 1), 0);
  assert.equal(settleCollapseTarget(0.92, 0, 1), 1);
  assert.equal(settleCollapseTarget(0.16, 0, 0), 1);
  assert.equal(settleCollapseTarget(0.05, 0.4, 0), 1);
  assert.equal(settleCollapseTarget(0.08, 0, 0), 0);
  assert.equal(stretchProgress(0), 0);
  assert.equal(stretchProgress(MELAR), 1);
  assert.ok(rubberBandCollapse(MELAR - 0.5) > MELAR - 0.5);
  assert.ok(rubberBandCollapse(1.5) < 1.5);
});

test('Editor baru: multi-hari, harian, warna sendiri, undangan/konferensi .ics', () => {
  const multi: CalendarEvent = {
    id: 'multi', title: 'Kemah warga', date: '2027-01-08', endDate: '2027-01-10',
    time: '18:00', endTime: '19:00', category: 'family', repeat: 'none',
    color: '#F2B63C', conferenceUrl: 'https://meet.jit.si/tanggalan-multi',
    invitees: ['Budi', 'sari@example.com'],
    attachments: [{ name: 'rundown.pdf', size: 2048 }],
    timezone: '(GMT+7) Waktu Indonesia Barat',
  };
  assert.equal(getEventsForDate([multi], '2027-01-07').length, 0);
  assert.equal(getEventsForDate([multi], '2027-01-08').length, 1);
  assert.equal(getEventsForDate([multi], '2027-01-09').length, 1);
  assert.equal(getEventsForDate([multi], '2027-01-10').length, 1);
  assert.equal(getEventsForDate([multi], '2027-01-11').length, 0);
  assert.equal(eventColor(multi), '#F2B63C');
  assert.equal(eventOnColor(multi), '#FFFFFF');
  const daily: CalendarEvent = {
    id: 'harian', title: 'Olahraga pagi', date: '2027-01-01', time: '06:00',
    category: 'personal', repeat: 'daily',
  };
  assert.equal(getEventsForDate([daily], '2027-01-02').length, 1);
  assert.equal(getEventsForDate([daily], '2026-12-31').length, 0);
  const parsed = parseIcsEvents(
    [
      'BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:x@t',
      'DTSTART:20270108T180000', 'DTEND:20270110T190000',
      'SUMMARY:Kemah warga', 'URL:https://meet.jit.si/tanggalan-multi',
      'ATTENDEE;CN=Budi:mailto:undangan@tanggalan.local',
      'RRULE:FREQ=DAILY', 'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n')
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].endDate, '2027-01-10');
  assert.equal(parsed[0].endTime, '19:00');
  assert.equal(parsed[0].repeat, 'daily');
  assert.deepEqual(parsed[0].invitees, ['Budi']);
  assert.equal(parsed[0].conferenceUrl, 'https://meet.jit.si/tanggalan-multi');
});

test('Fondasi data: migrasi acara lama aman, field tak dikenal dipertahankan', () => {
  const legacy = [
    {
      id: 'ev-lama',
      title: 'Arisan RT',
      date: '2027-01-05',
      time: '19:00',
      category: 'family',
      repeat: 'monthly',
      reminderMinutes: 30,
      attachments: [{ name: 'daftar.pdf', size: 123, catatanKhusus: 'tetap' }],
      fieldMasaDepan: { nested: [1, 2, 3] },
    },
    { id: 'rusak-tanggal', title: 'Tidak valid', date: '2027-02-30', category: 'personal', repeat: 'none' },
    { title: 'Tanpa id', date: '2027-01-06', category: 'personal', repeat: 'aneh', time: '25:99' },
  ];
  const migrated = migrateStoredEvents(legacy);
  assert.equal(migrated.items.length, 2);
  assert.equal(migrated.dropped, 1);
  assert.ok(migrated.repaired >= 2);
  const [first, second] = migrated.items;
  assert.equal(first.uid, 'ev-lama@tanggalan.fsw'); // stabil, sama seperti UID .ics lama
  assert.equal(first.source, 'local');
  assert.equal(first.updatedAt, undefined); // tidak dikarang saat migrasi
  assert.deepEqual((first as unknown as Record<string, unknown>).fieldMasaDepan, { nested: [1, 2, 3] });
  assert.deepEqual(first.remindersMinutes, [30]);
  assert.ok(first.attachments?.[0].id?.startsWith('att-'));
  assert.equal(
    (first.attachments?.[0] as unknown as Record<string, unknown>).catatanKhusus,
    'tetap'
  );
  // Migrasi ulang hasil migrasi: idempoten, uid/id lampiran tidak berubah.
  const again = migrateStoredEvents(migrated.items);
  assert.equal(again.dropped, 0);
  assert.equal(again.items[0].uid, first.uid);
  assert.equal(again.items[0].attachments?.[0].id, first.attachments?.[0].id);
  assert.ok(second.id.startsWith('legacy-'));
  assert.equal(second.repeat, 'none');
  assert.equal(second.time, undefined);

  // Teks rusak / bukan daftar: ok=false supaya pemanggil membackup, bukan menimpa.
  assert.equal(parseStoredEvents('{bukan json').ok, false);
  assert.equal(parseStoredEvents('{"bukan":"daftar"}').ok, false);
  assert.equal(parseStoredEvents(null).ok, true);
  assert.equal(parseStoredEvents(JSON.stringify(legacy)).items.length, 2);

  // Kalender lama: uid/source diisi, field tak dikenal dipertahankan, duplikat dibuang.
  const calendars = migrateStoredCalendars([
    { id: 'personal', label: 'Pribadi', color: '#4F6DF5', ikonKhusus: 'rumah' },
    { id: 'personal', label: 'Duplikat', color: '#000000' },
    { id: 'kerja-rt', label: 'Kerja RT', color: '#0E966C' },
  ]);
  assert.equal(calendars.items.length, 2);
  assert.equal(calendars.dropped, 1);
  assert.equal(calendars.items[0].uid, 'cal-personal@tanggalan.fsw');
  assert.equal(
    (calendars.items[0] as unknown as Record<string, unknown>).ikonKhusus,
    'rumah'
  );
});

test('Fondasi data: dedupe impor .ics berdasarkan UID, impor ulang idempoten', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:rapat-123@luar.example',
    'DTSTART:20270110T090000',
    'SUMMARY:Rapat warga',
    'RRULE:FREQ=WEEKLY;COUNT=4',
    'EXDATE:20270124T090000',
    'ATTACH;FILENAME=agenda.pdf;X-TANGGALAN-ATTACHMENT-ID=att-agenda:tanggalan-lampiran:agenda.pdf',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:rapat-123@luar.example',
    'DTSTART:20270110T100000',
    'SUMMARY:Rapat warga (revisi)',
    'RRULE:FREQ=WEEKLY;COUNT=4',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const incoming = parseIcsEvents(ics);
  assert.equal(incoming.length, 2);
  assert.equal(incoming[0].uid, 'rapat-123@luar.example');
  assert.equal(incoming[0].externalId, 'rapat-123@luar.example');
  assert.equal(incoming[0].source, 'ics');
  assert.equal(incoming[0].attachments?.[0].id, 'att-agenda');
  assert.deepEqual(incoming[0].recurrence, {
    freq: 'weekly',
    count: 4,
    exceptions: ['2027-01-24'],
  });

  const now = new Date('2027-01-02T00:00:00.000Z');
  const first = mergeImportedEvents([], incoming, now);
  assert.equal(first.length, 1); // duplikat UID di dalam berkas: terakhir menang
  assert.equal(first[0].title, 'Rapat warga (revisi)');
  assert.equal(first[0].time, '10:00');

  // Pengguna memindahkan ke kalender lain + menandai selesai, lalu impor ulang.
  const local: CalendarEvent[] = [
    { ...first[0], category: 'work', completedDates: ['2027-01-10'] },
  ];
  const second = mergeImportedEvents(local, parseIcsEvents(ics), now);
  assert.equal(second.length, 1);
  assert.equal(second[0].id, local[0].id);
  assert.equal(second[0].category, 'work');
  assert.deepEqual(second[0].completedDates, ['2027-01-10']);

  // Ekspor Tanggalan sendiri (UID turunan id) juga tidak menggandakan.
  const own: CalendarEvent = {
    id: 'ev-sendiri', title: 'Sendiri', date: '2027-01-11',
    category: 'personal', repeat: 'none', uid: 'ev-sendiri@tanggalan.fsw', source: 'local',
  };
  const reimported = parseIcsEvents(
    ['BEGIN:VEVENT', 'UID:ev-sendiri@tanggalan.fsw', 'DTSTART:20270111', 'SUMMARY:Sendiri', 'END:VEVENT'].join('\r\n')
  );
  assert.equal(reimported[0].id, 'ev-sendiri');
  assert.equal(mergeImportedEvents([own], reimported, now).length, 1);
});

test('Fondasi data: recurrence count/endDate/exceptions/interval diekspansi benar', () => {
  const weekly: CalendarEvent = {
    id: 'mingguan', title: 'Mingguan', date: '2027-01-01', // Jumat
    category: 'personal', repeat: 'weekly',
    recurrence: { freq: 'weekly', count: 3, exceptions: ['2027-01-08'] },
  };
  assert.equal(isEventOccurrenceStart(weekly, '2027-01-01'), true);
  assert.equal(isEventOccurrenceStart(weekly, '2027-01-08'), false); // EXDATE
  assert.equal(isEventOccurrenceStart(weekly, '2027-01-15'), true);
  // COUNT=3 menghitung kejadian yang dikecualikan juga (semantik RRULE).
  assert.equal(isEventOccurrenceStart(weekly, '2027-01-22'), false);
  assert.equal(getEventsForDate([weekly], '2027-01-15').length, 1);

  const bounded: CalendarEvent = {
    id: 'harian', title: 'Harian', date: '2027-01-01',
    category: 'personal', repeat: 'daily',
    recurrence: { freq: 'daily', interval: 2, endDate: '2027-01-05' },
  };
  assert.equal(isEventOccurrenceStart(bounded, '2027-01-01'), true);
  assert.equal(isEventOccurrenceStart(bounded, '2027-01-02'), false); // interval 2
  assert.equal(isEventOccurrenceStart(bounded, '2027-01-05'), true); // endDate inklusif
  assert.equal(isEventOccurrenceStart(bounded, '2027-01-07'), false);

  // Bulanan tanggal 31: bulan tanpa 31 tidak menghasilkan kejadian dan
  // tidak menghabiskan count.
  const monthly: CalendarEvent = {
    id: 'bulanan31', title: 'Akhir bulan', date: '2027-01-31',
    category: 'personal', repeat: 'monthly',
    recurrence: { freq: 'monthly', count: 3 },
  };
  assert.equal(isEventOccurrenceStart(monthly, '2027-02-28'), false);
  assert.equal(isEventOccurrenceStart(monthly, '2027-03-31'), true);
  assert.equal(isEventOccurrenceStart(monthly, '2027-05-31'), true); // kejadian ke-3
  assert.equal(isEventOccurrenceStart(monthly, '2027-07-31'), false);

  // Selapan tetap 35 hari; interval 2 = 70 hari. Data lama tanpa recurrence utuh.
  const selapan: CalendarEvent = {
    id: 'selapan2', title: 'Selapanan', date: '2027-01-01',
    category: 'tradition', repeat: 'selapan',
    recurrence: { freq: 'selapan', interval: 2 },
  };
  assert.equal(isEventOccurrenceStart(selapan, '2027-02-05'), false);
  assert.equal(isEventOccurrenceStart(selapan, '2027-03-12'), true);
  const legacyDaily: CalendarEvent = {
    id: 'lama', title: 'Lama', date: '2027-01-01', category: 'personal', repeat: 'daily',
  };
  assert.equal(isEventOccurrenceStart(legacyDaily, '2027-06-01'), true);

  // Stamp simpan editor: uid/updatedAt/id lampiran terisi, freq mengikuti repeat,
  // field tak dikenal + exceptions lama dipertahankan.
  const stamped = stampEventForSave(
    {
      ...weekly,
      repeat: 'monthly',
      attachments: [{ name: 'x.pdf' }],
      fieldLain: 'tetap',
    } as CalendarEvent,
    new Date('2027-01-03T00:00:00.000Z')
  );
  assert.equal(stamped.uid, 'mingguan@tanggalan.fsw');
  assert.equal(stamped.updatedAt, '2027-01-03T00:00:00.000Z');
  assert.equal(stamped.recurrence?.freq, 'monthly');
  assert.deepEqual(stamped.recurrence?.exceptions, ['2027-01-08']);
  assert.ok(stamped.attachments?.[0].id?.startsWith('att-'));
  assert.equal((stamped as unknown as Record<string, unknown>).fieldLain, 'tetap');
});

/* ---------------- Poin 2: sinkron kalender perangkat ---------------- */
import {
  applyPushResults,
  buildDeviceRrule,
  deviceEventToLocal,
  localEventToDeviceInput,
  parseDeviceRrule,
  planDeviceSync,
  type DeviceCalendar,
  type DeviceEventRaw,
} from '../src/lib/deviceSync';

const SYNC_CALS: DeviceCalendar[] = [
  {
    id: '1', name: 'Ponsel saya', accountName: 'ferry@example.com',
    accountType: 'com.google', color: 0, primary: true, visible: true,
    accessLevel: 700, writable: true, syncEvents: true,
  },
  {
    id: '2', name: 'Libur bersama', accountName: 'ferry@example.com',
    accountType: 'com.google', color: 0, primary: false, visible: true,
    accessLevel: 200, writable: false, syncEvents: true,
  },
];

function deviceRaw(partial: Partial<DeviceEventRaw>): DeviceEventRaw {
  return {
    deviceEventId: '10', calendarId: '1', title: 'Pengajian Rutin',
    description: '', location: 'Musholla RT 17',
    beginMs: new Date(2027, 0, 1, 19, 30).getTime(),
    endMs: new Date(2027, 0, 1, 21, 0).getTime(),
    allDay: false, timezone: 'Asia/Jakarta', rrule: '', exdate: '',
    uid2445: '', deleted: false,
    ...partial,
  };
}

const syncOpts = {
  calendars: SYNC_CALS,
  selectedCalendarIds: ['1', '2'],
  targetCalendarId: '1',
  fallbackCategory: 'personal',
  lastSyncAt: '2027-01-01T00:00:00.000Z',
  now: new Date('2027-01-02T00:00:00.000Z'),
};

test('sinkron perangkat: tarik baru + dedupe uid/externalId idempoten', () => {
  const raw = deviceRaw({ uid2445: 'pengajian@perangkat' });
  const first = planDeviceSync([], [raw], syncOpts);
  assert.equal(first.stats.pulledNew, 1);
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].uid, 'pengajian@perangkat');
  assert.equal(first.events[0].source, 'device-calendar');
  assert.equal(first.events[0].externalId, 'device:1:10');
  assert.equal(first.events[0].date, '2027-01-01');
  assert.equal(first.events[0].time, '19:30');
  assert.equal(first.events[0].endTime, '21:00');
  // Sinkron ulang data yang sama: tidak ada duplikat, tidak ada kiriman.
  const second = planDeviceSync(first.events, [raw], {
    ...syncOpts, lastSyncAt: '2027-01-02T00:00:00.000Z',
  });
  assert.equal(second.events.length, 1);
  assert.equal(second.stats.pulledNew, 0);
  assert.equal(second.toPush.length, 0);
  // Tanpa UID_2445 pun dedupe lewat externalId.
  const noUid = deviceRaw({ deviceEventId: '11', title: 'Arisan' });
  const a = planDeviceSync([], [noUid], syncOpts);
  const b = planDeviceSync(a.events, [noUid], syncOpts);
  assert.equal(b.events.length, 1);
  assert.equal(b.toPush.length, 0);
});

test('sinkron perangkat: kirim lokal ke target, hasil kirim menautkan externalId', () => {
  const local: CalendarEvent = {
    id: 'lokal1', title: 'Rapat RT', date: '2027-01-05', time: '20:00',
    endTime: '21:00', category: 'personal', repeat: 'none',
    uid: 'lokal1@tanggalan.fsw', source: 'local',
    updatedAt: '2027-01-01T10:00:00.000Z',
  };
  const plan = planDeviceSync([local], [], syncOpts);
  assert.equal(plan.stats.pushedNew, 1);
  assert.equal(plan.toPush[0].calendarId, '1');
  assert.equal(plan.toPush[0].uid, 'lokal1@tanggalan.fsw');
  const stats = { ...plan.stats };
  const applied = applyPushResults(
    plan.events,
    [{ uid: 'lokal1@tanggalan.fsw', calendarId: '1', deviceEventId: '99', ok: true }],
    stats,
    new Date('2027-01-02T00:00:00.000Z')
  );
  assert.equal(applied[0].externalId, 'device:1:99');
  // Putaran berikutnya dengan salinan perangkat yang sama: sudah cocok.
  const echoed = deviceRaw({
    deviceEventId: '99', title: 'Rapat RT', location: '',
    beginMs: new Date(2027, 0, 5, 20, 0).getTime(),
    endMs: new Date(2027, 0, 5, 21, 0).getTime(),
    uid2445: 'lokal1@tanggalan.fsw',
  });
  const again = planDeviceSync(applied, [echoed], {
    ...syncOpts, lastSyncAt: '2027-01-02T00:00:00.000Z',
  });
  assert.equal(again.events.length, 1);
  assert.equal(again.toPush.length, 0);
  assert.equal(again.stats.pulledUpdated, 0);
});

test('sinkron perangkat: konflik lokal-menang, perangkat-menang, hanya-baca, sampah', () => {
  const raw = deviceRaw({ title: 'Judul perangkat' });
  const pulled = planDeviceSync([], [raw], syncOpts).events;
  // Lokal diubah setelah sinkron terakhir -> lokal menang + dikirim.
  const editedLocal = [{ ...pulled[0], title: 'Judul lokal baru', updatedAt: '2027-01-01T12:00:00.000Z' }];
  const conflict = planDeviceSync(editedLocal, [raw], syncOpts);
  assert.equal(conflict.stats.conflictsLocalWins, 1);
  assert.equal(conflict.events[0].title, 'Judul lokal baru');
  assert.equal(conflict.toPush.length, 1);
  assert.equal(conflict.toPush[0].deviceEventId, '10');
  // Lokal tidak berubah sejak sinkron -> versi perangkat menang.
  const deviceWins = planDeviceSync(
    [{ ...pulled[0], updatedAt: '2026-12-31T00:00:00.000Z' }],
    [deviceRaw({ title: 'Judul perangkat v2' })],
    syncOpts
  );
  assert.equal(deviceWins.stats.pulledUpdated, 1);
  assert.equal(deviceWins.events[0].title, 'Judul perangkat v2');
  assert.equal(deviceWins.toPush.length, 0);
  // Kalender hanya-baca: ditarik, perubahan lokal tidak dikirim balik.
  const readOnlyRaw = deviceRaw({ deviceEventId: '20', calendarId: '2', title: 'Libur' });
  const roPulled = planDeviceSync([], [readOnlyRaw], syncOpts).events;
  const roEdited = [{ ...roPulled[0], title: 'Libur diubah', updatedAt: '2027-01-01T12:00:00.000Z' }];
  const roPlan = planDeviceSync(roEdited, [readOnlyRaw], syncOpts);
  assert.equal(roPlan.toPush.length, 0);
  assert.equal(roPlan.stats.skippedReadOnly, 1);
  // Sampah tertaut menghapus salinan perangkat; tidak dihidupkan lagi.
  const trashed = [{ ...pulled[0], deletedAt: '2027-01-01T13:00:00.000Z' }];
  const trashPlan = planDeviceSync(trashed, [raw], syncOpts);
  assert.deepEqual(trashPlan.toDelete, [{ calendarId: '1', deviceEventId: '10' }]);
  assert.ok(trashPlan.events[0].deletedAt);
  // DELETED dari perangkat memasukkan acara lokal ke Sampah.
  const deletedPlan = planDeviceSync(pulled, [deviceRaw({ deleted: true })], syncOpts);
  assert.equal(deletedPlan.stats.trashedFromDevice, 1);
  assert.ok(deletedPlan.events[0].deletedAt);
  // Tanpa kalender tujuan: acara lokal jujur belum dikirim.
  const noTarget = planDeviceSync(
    [{ id: 'x', title: 'X', date: '2027-01-03', category: 'personal', repeat: 'none' }],
    [],
    { ...syncOpts, targetCalendarId: null }
  );
  assert.equal(noTarget.toPush.length, 0);
  assert.equal(noTarget.stats.skippedNoTarget, 1);
});

test('sinkron perangkat: seharian, selapan, RRULE bolak-balik', () => {
  // Seharian multi-hari: DTEND eksklusif UTC.
  const allDay = deviceEventToLocal(
    deviceRaw({
      allDay: true, title: 'Libur panjang',
      beginMs: Date.UTC(2027, 0, 1), endMs: Date.UTC(2027, 0, 4),
    }),
    'personal'
  ).event;
  assert.equal(allDay.date, '2027-01-01');
  assert.equal(allDay.endDate, '2027-01-03');
  assert.equal(allDay.time, undefined);
  const back = localEventToDeviceInput(allDay, '1');
  assert.equal(back.beginMs, Date.UTC(2027, 0, 1));
  assert.equal(back.endMs, Date.UTC(2027, 0, 4));
  // Selapan <-> FREQ=DAILY;INTERVAL=35.
  const selapan: CalendarEvent = {
    id: 's1', title: 'Selapanan', date: '2027-01-01', category: 'tradition',
    repeat: 'selapan', recurrence: { freq: 'selapan', interval: 1 },
  };
  assert.equal(buildDeviceRrule(selapan), 'FREQ=DAILY;INTERVAL=35');
  const parsedSelapan = parseDeviceRrule('FREQ=DAILY;INTERVAL=70');
  assert.equal(parsedSelapan.repeat, 'selapan');
  assert.equal(parsedSelapan.recurrence?.interval, 2);
  // Mingguan + COUNT + EXDATE bolak-balik.
  const weekly = deviceEventToLocal(
    deviceRaw({
      rrule: 'FREQ=WEEKLY;COUNT=4',
      exdate: '20270108T123000Z',
    }),
    'personal'
  ).event;
  assert.equal(weekly.repeat, 'weekly');
  assert.equal(weekly.recurrence?.count, 4);
  assert.deepEqual(weekly.recurrence?.exceptions, [
    new Date(Date.UTC(2027, 0, 8, 12, 30)).toLocaleDateString('en-CA'),
  ]);
  assert.equal(buildDeviceRrule(weekly), 'FREQ=WEEKLY;COUNT=4');
  // BYDAY di luar pola: diimpor terdekat + ditandai tidak didukung penuh.
  assert.equal(parseDeviceRrule('FREQ=WEEKLY;BYDAY=MO,WE').unsupported, true);
});

test('Detail poin 4: ubah satu kejadian memisah dari seri via EXDATE', () => {
  const series: CalendarEvent = {
    id: 'pengajian', uid: 'pengajian@tanggalan.fsw', title: 'Pengajian Rutin',
    date: '2027-01-01', time: '19:30', endTime: '21:00',
    category: 'tradition', repeat: 'weekly',
    recurrence: { freq: 'weekly' },
    attachments: [{ id: 'att-1', name: 'kitab.pdf', size: 2048, type: 'application/pdf' }],
    completedDates: ['2027-01-08'],
  };
  // Kejadian multi-hari: ketukan hari ke-2 menunjuk mulai kejadiannya.
  const multi: CalendarEvent = { ...series, id: 'retret', date: '2027-01-01', endDate: '2027-01-03' };
  assert.equal(occurrenceStartForDate(multi, '2027-01-09'), '2027-01-08');
  assert.equal(occurrenceStartForDate(series, '2027-01-09'), null);

  const edited: CalendarEvent = {
    ...series,
    title: 'Pengajian Rutin (pindah tempat)',
    date: '2027-01-08',
    location: 'Masjid RT 17',
    attachments: [
      { id: 'att-1', name: 'kitab.pdf', size: 2048, type: 'application/pdf' },
      { id: 'att-baru', name: 'catatan.txt', size: 12 },
    ],
  };
  const { series: updated, detached, attachmentCopies } = splitOccurrenceEdit(
    series, edited, '2027-01-08', 'ev-lepas', new Date('2027-01-02T00:00:00.000Z')
  );
  // Seri utuh kecuali EXDATE; kejadian 8 Jan hilang, 1 & 15 Jan tetap.
  assert.deepEqual(updated.recurrence?.exceptions, ['2027-01-08']);
  assert.equal(updated.title, 'Pengajian Rutin');
  assert.equal(getEventsForDate([updated], '2027-01-08').length, 0);
  assert.equal(getEventsForDate([updated], '2027-01-15').length, 1);
  // Acara lepas: id/uid baru, tidak berulang, tanda selesai kejadian itu ikut.
  assert.equal(detached.id, 'ev-lepas');
  assert.equal(detached.uid, 'ev-lepas@tanggalan.fsw');
  assert.equal(detached.repeat, 'none');
  assert.equal(detached.recurrence, undefined);
  assert.equal(detached.date, '2027-01-08');
  assert.deepEqual(detached.completedDates, ['2027-01-08']);
  // Lampiran warisan seri dapat id baru + rencana salin blob; yang baru tetap.
  assert.equal(attachmentCopies.length, 1);
  assert.equal(attachmentCopies[0].from, 'att-1');
  assert.equal(detached.attachments?.[0].id, attachmentCopies[0].to);
  assert.equal(detached.attachments?.[1].id, 'att-baru');

  // Hapus satu kejadian = EXDATE saja, seri tidak masuk Sampah.
  const afterDelete = withOccurrenceException(series, '2027-01-15');
  assert.equal(afterDelete.deletedAt, undefined);
  assert.equal(getEventsForDate([afterDelete], '2027-01-15').length, 0);
  assert.equal(getEventsForDate([afterDelete], '2027-01-22').length, 1);
});

test('Detail poin 4: undangan .ics METHOD:REQUEST hanya ke alamat email', () => {
  const ev: CalendarEvent = {
    id: 'rapat', uid: 'rapat@tanggalan.fsw', title: 'Rapat Warga, RT 17',
    date: '2027-01-01', time: '19:30', endTime: '21:00',
    category: 'personal', repeat: 'weekly',
    recurrence: { freq: 'weekly', exceptions: ['2027-01-15'] },
    location: 'Balai RT 17',
    invitees: ['budi@example.com', 'Pak RT', 'sari@example.co.id', 'budi@example.com'],
    updatedAt: '2027-01-02T00:00:00.000Z',
  };
  assert.deepEqual(inviteeEmails(ev), ['budi@example.com', 'sari@example.co.id']);

  const seriesIcs = buildInviteIcs(ev, { now: new Date('2027-01-02T01:00:00.000Z') });
  assert.ok(seriesIcs.includes('METHOD:REQUEST'));
  assert.ok(seriesIcs.includes('UID:rapat@tanggalan.fsw'));
  assert.ok(seriesIcs.includes('ORGANIZER;CN=Pengguna Tanggalan:mailto:undangan@tanggalan.local'));
  assert.ok(seriesIcs.includes('ATTENDEE;CN=budi@example.com;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:budi@example.com'));
  assert.ok(!seriesIcs.includes('Pak RT'));
  assert.ok(seriesIcs.includes('RRULE:FREQ=WEEKLY'));
  assert.ok(seriesIcs.includes('EXDATE:20270115T193000'));
  assert.ok(seriesIcs.includes('SUMMARY:Rapat Warga\\, RT 17'));
  assert.ok(!seriesIcs.includes('RECURRENCE-ID'));

  // Undangan satu kejadian: RECURRENCE-ID, tanpa RRULE/EXDATE.
  const occIcs = buildInviteIcs(ev, {
    occurrenceDateKey: '2027-01-08',
    now: new Date('2027-01-02T01:00:00.000Z'),
  });
  assert.ok(occIcs.includes('DTSTART:20270108T193000'));
  assert.ok(occIcs.includes('RECURRENCE-ID:20270108T193000'));
  assert.ok(!occIcs.includes('RRULE'));
  assert.ok(!occIcs.includes('EXDATE'));
});

test('Detail poin 4: batas lampiran berkas ditolak dengan alasan jelas', () => {
  assert.equal(attachmentRejectReason({ name: 'a.pdf', size: 1024 }, 0), null);
  assert.ok(attachmentRejectReason({ name: 'besar.zip', size: MAX_ATTACHMENT_BYTES + 1 }, 0));
  assert.ok(attachmentRejectReason({ name: 'a.pdf', size: 1 }, MAX_ATTACHMENTS_PER_EVENT));
  assert.ok(attachmentRejectReason({ name: '  ', size: 1 }, 0));
});

test('SQLite: skema multi-kalender, normalisasi + verifikasi baca-balik, rollback terdeteksi', () => {
  const schema = SQLITE_SCHEMA.join('\n');
  assert.match(schema, /CREATE TABLE IF NOT EXISTS calendars/);
  assert.match(schema, /calendar_id TEXT NOT NULL REFERENCES calendars\(id\)/);
  assert.match(schema, /idx_events_calendar_date/);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS meta/);

  const snapshot = normalizeSnapshot({
    events: [
      {
        id: 'ev-1', title: 'Rapat', date: '2027-01-05', category: 'work', repeat: 'none',
        // field asing harus utuh lewat payload
        ...({ customField: 'tetap' } as Record<string, unknown>),
      } as never,
      { id: 'ev-2', title: 'Acara kalender hilang', date: '2027-01-06', category: 'hilang', repeat: 'none' },
      { id: 'ev-3', title: 'Di sampah', date: '2027-01-07', category: 'personal', repeat: 'none', deletedAt: '2027-01-08T00:00:00.000Z' },
    ],
    calendars: DEFAULT_CALENDARS,
    defaultCalendarId: 'work',
  });
  // Kalender yang hilang dipulihkan, bukan acara dibuang (multi-kalender utuh).
  assert.ok(snapshot.calendars.some((c) => c.id === 'hilang'));
  assert.equal(snapshot.events.length, 3);
  assert.ok(snapshot.events.every((e) => e.uid));
  assert.equal((snapshot.events[0] as unknown as Record<string, unknown>).customField, 'tetap');

  // Simulasi baca-balik payload SQLite: JSON round-trip harus lolos verifikasi.
  const readBack = normalizeSnapshot(JSON.parse(JSON.stringify(snapshot)));
  assert.deepEqual(verifySnapshot(snapshot, readBack), { ok: true, reason: '' });
  assert.equal(snapshotChecksum(snapshot), snapshotChecksum(readBack));

  // Korupsi / kehilangan baris harus gagal verifikasi (= rollback, bukan commit).
  const missing = { ...readBack, events: readBack.events.slice(1) };
  assert.equal(verifySnapshot(snapshot, missing).ok, false);
  const tampered = JSON.parse(JSON.stringify(readBack));
  tampered.events[0].title = 'Diubah diam-diam';
  assert.equal(verifySnapshot(snapshot, normalizeSnapshot(tampered)).ok, false);

  const ensured = ensureCalendarsForEvents({
    events: [], calendars: DEFAULT_CALENDARS, defaultCalendarId: 'tidak-ada',
  });
  assert.equal(ensured.defaultCalendarId, 'personal');
});

test('Cuaca Open-Meteo: URL tanpa key, parse prakiraan/geocoding, label WMO, cache segar', () => {
  const place = { name: 'Malang', admin1: 'Jawa Timur', country: 'Indonesia', latitude: -7.98, longitude: 112.63, timezone: 'Asia/Jakarta' };
  const forecastUrl = buildForecastUrl(place);
  assert.match(forecastUrl, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.match(forecastUrl, /current=temperature_2m/);
  assert.match(forecastUrl, /daily=weather_code/);
  assert.doesNotMatch(forecastUrl, /apikey|api_key|key=/i);
  assert.match(buildGeocodingUrl('Malang', 'id'), /geocoding-api\.open-meteo\.com/);

  const parsed = parseForecast({
    current: {
      time: '2027-01-02T10:00', temperature_2m: 29.4, apparent_temperature: 33.1,
      relative_humidity_2m: 70, weather_code: 61, wind_speed_10m: 9.2, is_day: 1,
    },
    daily: {
      time: ['2027-01-02', '2027-01-03'],
      weather_code: [61, 0],
      temperature_2m_max: [31, 32],
      temperature_2m_min: [23, 22],
      precipitation_probability_max: [80, null],
    },
  });
  assert.ok(parsed);
  assert.equal(parsed.currentTemp, 29.4);
  assert.equal(parsed.daily.length, 2);
  assert.equal(parsed.daily[0].precipProbMax, 80);
  assert.equal(parsed.daily[1].precipProbMax, null);
  assert.equal(parseForecast({ current: {} }), null);
  assert.equal(parseForecast(null), null);

  const places = parseGeocodingResults({
    results: [
      { name: 'Malang', admin1: 'Jawa Timur', country: 'Indonesia', latitude: -7.98, longitude: 112.63, timezone: 'Asia/Jakarta' },
      { name: 'Rusak' },
    ],
  });
  assert.equal(places.length, 1);
  assert.equal(places[0].name, 'Malang');
  assert.deepEqual(parseGeocodingResults({}), []);

  assert.equal(weatherCodeLabel(0, 'id'), 'Cerah');
  assert.equal(weatherCodeLabel(95, 'id'), 'Badai petir');
  assert.equal(weatherCodeLabel(999, 'id'), 'Tidak diketahui');
  assert.equal(weatherIconKind(0, true), 'sun');
  assert.equal(weatherIconKind(0, false), 'moon');
  assert.equal(weatherIconKind(63, true), 'rain');
  assert.equal(weatherIconKind(95, true), 'storm');

  const now = new Date('2027-01-02T10:00:00.000Z');
  const fresh = { placeKey: 'x', fetchedAt: '2027-01-02T09:30:00.000Z', data: parsed };
  const stale = { placeKey: 'x', fetchedAt: '2027-01-02T07:00:00.000Z', data: parsed };
  assert.equal(isCacheFresh(fresh, now), true);
  assert.equal(isCacheFresh(stale, now), false);
  assert.equal(isCacheFresh(null, now), false);
});

test('Hijriah tiga metode: Kemenag default, NU ikhbar, Umm al-Qura', () => {
  const jan1Kemenag = getDaySummary(new Date(2027, 0, 1), 'kemenag');
  assert.equal(jan1Kemenag.hijri.day, 23);
  assert.equal(jan1Kemenag.hijri.month, 7);
  assert.equal(jan1Kemenag.javanese.weton, 'Jumat Pon');
  assert.equal(jan1Kemenag.hijri.isEstimate, false);
  const jan1Nu = getDaySummary(new Date(2027, 0, 1), 'nu');
  assert.equal(jan1Nu.hijri.day, 22);
  assert.equal(jan1Nu.hijri.month, 7);
  assert.equal(jan1Nu.hijri.isEstimate, false);
  const jan1Umm = getDaySummary(new Date(2027, 0, 1), 'umm-al-qura');
  assert.equal(jan1Umm.hijri.day, 23);
  assert.equal(jan1Umm.hijri.month, 7);
  // 1 Sya'ban: Kemenag 9 Jan, NU 10 Jan 2027
  assert.equal(getDaySummary(new Date(2027, 0, 9), 'kemenag').hijri.day, 1);
  assert.equal(getDaySummary(new Date(2027, 0, 9), 'kemenag').hijri.month, 8);
  assert.equal(getDaySummary(new Date(2027, 0, 10), 'nu').hijri.day, 1);
  assert.equal(getDaySummary(new Date(2027, 0, 10), 'nu').hijri.month, 8);
  // Ramadan 1448 belum ada ikhbar NU: perkiraan mengikuti Kemenag
  const ramadanNu = getDaySummary(new Date(2027, 1, 8), 'nu');
  assert.equal(ramadanNu.hijri.isEstimate, true);
});

import {
  LANGUAGE_GROUP_PRIMARY,
  LANGUAGE_GROUP_REGIONAL,
  LANGUAGE_OPTIONS,
  UI_TEXT,
  getHolidayRegionForLang,
} from '../src/data/i18n';

test('Sesi 10: 12 bahasa terbagi 2 grup & pemetaan wilayah libur otomatis', () => {
  assert.equal(LANGUAGE_OPTIONS.length, 12);
  assert.equal(LANGUAGE_GROUP_PRIMARY.length, 3);
  assert.equal(LANGUAGE_GROUP_REGIONAL.length, 9);
  assert.equal(getHolidayRegionForLang('ms'), 'MY');
  assert.equal(getHolidayRegionForLang('en'), 'SG');
  assert.equal(getHolidayRegionForLang('id'), 'ID');
  for (const opt of LANGUAGE_GROUP_REGIONAL) {
    assert.equal(getHolidayRegionForLang(opt.code), 'ID', `${opt.code} must map to ID`);
    assert.ok(UI_TEXT[opt.code].settingsTitle.length > 0);
  }
});

import { smartParseEventText } from '../src/lib/smartParse';
import { getStickerById, STICKER_CATEGORIES, STICKERS } from '../src/data/stickers';
import {
  buildShareInviteText,
  detectMeetingProvider,
  normalizeMeetingUrl,
} from '../src/lib/events';

test('Sesi 15: smartParseEventText mengekstrak jadwal Indonesia & Inggris (8 skenario)', () => {
  // Base: Jumat, 1 Januari 2027
  const base = new Date(2027, 0, 1);

  // 1. Indonesia relatif + jam titik + lokasi
  const s1 = smartParseEventText('Rapat RT besok jam 19.30 di balai warga', base);
  assert.ok(s1 && s1.hasSignal);
  assert.equal(s1.title, 'Rapat RT');
  assert.equal(s1.date, '2027-01-02');
  assert.equal(s1.time, '19:30');
  assert.equal(s1.location, 'balai warga');

  // 2. Rentang jam + lusa + lokasi
  const s2 = smartParseEventText('Workshop Desain lusa 14:00-15:30 di ruang kreativitas', base);
  assert.ok(s2 && s2.hasSignal);
  assert.equal(s2.title, 'Workshop Desain');
  assert.equal(s2.date, '2027-01-03');
  assert.equal(s2.time, '14:00');
  assert.equal(s2.endTime, '15:30');
  assert.equal(s2.location, 'ruang kreativitas');

  // 3. Pukul malam (meridiem Indonesia) + hari ini
  const s3 = smartParseEventText('Pengajian hari ini pukul 7 malam di musholla', base);
  assert.ok(s3 && s3.hasSignal);
  assert.equal(s3.title, 'Pengajian');
  assert.equal(s3.date, '2027-01-01');
  assert.equal(s3.time, '19:00');
  assert.equal(s3.location, 'musholla');

  // 4. Nama hari bahasa Indonesia (Senin dari Jumat 1 Jan -> 4 Jan 2027)
  const s4 = smartParseEventText('Evaluasi Tim Senin jam 9', base);
  assert.ok(s4 && s4.hasSignal);
  assert.equal(s4.title, 'Evaluasi Tim');
  assert.equal(s4.date, '2027-01-04');
  assert.equal(s4.time, '09:00');

  // 5. Format tanggal DD Mon + jam
  const s5 = smartParseEventText('Kontrol Dokter 12 Jan 09.30 di RSUD', base);
  assert.ok(s5 && s5.hasSignal);
  assert.equal(s5.title, 'Kontrol Dokter');
  assert.equal(s5.date, '2027-01-12');
  assert.equal(s5.time, '09:30');
  assert.equal(s5.location, 'RSUD');

  // 6. Format DD/MM/YYYY
  const s6 = smartParseEventText('Bayar listrik 20/01/2027', base);
  assert.ok(s6 && s6.hasSignal);
  assert.equal(s6.title, 'Bayar listrik');
  assert.equal(s6.date, '2027-01-20');

  // 7. Bahasa Inggris tomorrow + pm range
  const s7 = smartParseEventText('Sprint Sync tomorrow 2pm-3pm @ Zoom Room', base);
  assert.ok(s7 && s7.hasSignal);
  assert.equal(s7.title, 'Sprint Sync');
  assert.equal(s7.date, '2027-01-02');
  assert.equal(s7.time, '14:00');
  assert.equal(s7.endTime, '15:00');
  assert.equal(s7.location, 'Zoom Room');

  // 8. Bahasa Inggris nama hari + at 8 am
  const s8 = smartParseEventText('Coffee Catchup Saturday at 8 am', base);
  assert.ok(s8 && s8.hasSignal);
  assert.equal(s8.title, 'Coffee Catchup');
  assert.equal(s8.date, '2027-01-02');
  assert.equal(s8.time, '08:00');

  // Teks polos tanpa tanggal/jam/lokasi -> hasSignal false
  const plain = smartParseEventText('Beli buah segar', base);
  assert.ok(plain && plain.hasSignal === false);
});

test('Sesi 15: pustaka 24 stiker vektor SVG ringan & tautan rapat kustom HTTPS', () => {
  assert.ok(STICKERS.length >= 20 && STICKERS.length <= 24);
  assert.equal(STICKER_CATEGORIES.length, 4);
  const uniqueIds = new Set(STICKERS.map((s) => s.id));
  assert.equal(uniqueIds.size, STICKERS.length);
  assert.ok(getStickerById('meeting'));
  assert.equal(getStickerById('non-existent'), undefined);

  assert.equal(normalizeMeetingUrl('meet.google.com/abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
  assert.equal(normalizeMeetingUrl('https://zoom.us/j/123456789'), 'https://zoom.us/j/123456789');
  assert.equal(normalizeMeetingUrl('http://insecure.example.com'), null);
  assert.equal(normalizeMeetingUrl('javascript:alert(1)'), null);
  assert.equal(detectMeetingProvider('https://meet.google.com/abc'), 'meet');
  assert.equal(detectMeetingProvider('https://zoom.us/j/123'), 'zoom');
  assert.equal(detectMeetingProvider('https://meet.jit.si/tanggalan-x'), 'jitsi');
  assert.equal(detectMeetingProvider('https://teams.microsoft.com/l/meetup'), 'other');

  const text = buildShareInviteText({
    id: 'm1',
    title: 'Rapat Produk',
    date: '2027-01-05',
    time: '10:00',
    endTime: '11:00',
    category: 'work',
    repeat: 'none',
    location: 'Kantor Pusat',
    conferenceUrl: 'https://meet.google.com/abc-defg-hij',
  });
  assert.ok(text.includes('Rapat Produk'));
  assert.ok(text.includes('Kantor Pusat'));
  assert.ok(text.includes('Google Meet: https://meet.google.com/abc-defg-hij'));
});

test('Sesi 16: widget resmi dinamis (previewLayout, borderless, 14 palet, zero-lag cache & CI)', () => {
  const resRoot = path.resolve('android-native/app/src/main/res');
  const javaWidgets = path.resolve('android-native/capacitor-java/com/tanggalan/fsw/widgets');

  // 1. Tiga provider widget punya previewLayout, previewImage, updatePeriodMillis="0"
  const infos = [
    ['date_icon_widget_info.xml', 'widget_preview_date_icon'],
    ['countdown_widget_info.xml', 'widget_preview_countdown'],
    ['monthly_calendar_widget_info.xml', 'widget_preview_monthly_calendar'],
  ];
  for (const [file, previewName] of infos) {
    const xml = fs.readFileSync(path.join(resRoot, 'xml', file), 'utf8');
    assert.ok(xml.includes(`android:previewLayout="@layout/${previewName}"`), `${file} missing previewLayout`);
    assert.ok(xml.includes(`android:previewImage="@drawable/${previewName}"`), `${file} missing previewImage`);
    assert.ok(xml.includes('android:updatePeriodMillis="0"'), `${file} must keep updatePeriodMillis=0`);
    assert.ok(fs.existsSync(path.join(resRoot, 'layout', `${previewName}.xml`)), `Missing layout/${previewName}.xml`);
    const pngPath = path.join(resRoot, 'drawable-nodpi', `${previewName}.png`);
    assert.ok(fs.existsSync(pngPath) && fs.statSync(pngPath).size > 1024, `Missing/empty drawable-nodpi/${previewName}.png`);
  }

  // 2. Semua 13 drawable widget borderless (tanpa <stroke>)
  const drawables = [
    'widget_bg_rounded.xml',
    'widget_squircle_rounded.xml',
    'widget_pill_rounded.xml',
    'widget_capsule_top.xml',
    'widget_badge_red.xml',
    'widget_badge_amber.xml',
    'widget_holiday_soft.xml',
    'widget_cuti_soft.xml',
    'widget_event_solid.xml',
    'widget_note_tonal.xml',
    'widget_dot_red.xml',
    'widget_dot_amber.xml',
    'widget_dot_green.xml',
  ];
  for (const d of drawables) {
    const xml = fs.readFileSync(path.join(resRoot, 'drawable', d), 'utf8');
    assert.ok(!xml.includes('<stroke'), `Drawable ${d} must remain borderless (no <stroke>)`);
  }

  // 3. Layout compact + full + countdown lengkap
  assert.ok(fs.existsSync(path.join(resRoot, 'layout', 'widget_monthly_calendar_compact.xml')));
  const fullMonthLayout = fs.readFileSync(path.join(resRoot, 'layout', 'widget_monthly_calendar.xml'), 'utf8');
  assert.ok(fullMonthLayout.includes('widget_event_pill'));
  assert.ok(fullMonthLayout.includes('widget_note_pill'));
  assert.ok(fullMonthLayout.includes('widget_month_add_btn'));

  // 4. TanggalanWidgetSpec.java memuat 14 palet, uniform corners, dark contrast, cache & limits
  const specJava = fs.readFileSync(path.join(javaWidgets, 'TanggalanWidgetSpec.java'), 'utf8');
  for (let i = 0; i < 14; i++) {
    const code = String(i).padStart(2, '0');
    assert.ok(specJava.includes(`m.put("${code}"`), `Missing palette ${code} in TanggalanWidgetSpec.java`);
  }
  assert.ok(specJava.includes('LruCache<String, Bitmap>'));
  assert.ok(specJava.includes('MAX_BITMAP_WIDTH_PX = 720'));
  assert.ok(specJava.includes('UPDATE_DEBOUNCE_MS = 250L'));
  assert.ok(specJava.includes('OUT_OF_MONTH_ALPHA_DARK = 0.48f'));
  assert.ok(specJava.includes('CELL_CORNER_RADIUS_DP_FULL = 13f'));
  assert.ok(specJava.includes('CELL_CORNER_RADIUS_DP_COMPACT = 10f'));

  // 5. Off-UI-thread, resize dynamic, dan partial update
  const prefsJava = fs.readFileSync(path.join(javaWidgets, 'WidgetPrefs.java'), 'utf8');
  assert.ok(prefsJava.includes('Executors.newSingleThreadExecutor'));
  assert.ok(prefsJava.includes('scheduleRefreshAllWidgets'));
  const monthJava = fs.readFileSync(path.join(javaWidgets, 'MonthlyCalendarWidgetReceiver.java'), 'utf8');
  assert.ok(monthJava.includes('onAppWidgetOptionsChanged'));
  assert.ok(monthJava.includes('ACTION_OPEN_EDITOR'));
  const countJava = fs.readFileSync(path.join(javaWidgets, 'CountdownWidgetReceiver.java'), 'utf8');
  assert.ok(countJava.includes('partiallyUpdateAppWidget'));

  // 6. CI workflow menyalin drawable-nodpi & memvalidasi preview PNG
  const workflowSrc = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  assert.ok(workflowSrc.includes('res/drawable-nodpi'));
  assert.ok(workflowSrc.includes('drawable-nodpi/widget_preview_monthly_calendar.png'));
  assert.ok(workflowSrc.includes('layout/widget_monthly_calendar_compact.xml'));
});

test('Sesi 17: Menu Tahun + Shio/Picker, Jadwal 1 Tahun, Poles Minggu/Hari, Filter Libur & Anti-Sudut Putih', async () => {
  // TGL-069: YearOverviewView dinamis (tanpa hardcoded 2027), Shio, picker bottom sheet & swipe
  const yearSrc = fs.readFileSync(path.resolve('src/components/YearOverviewView.tsx'), 'utf8');
  assert.ok(!yearSrc.includes('onChangeYear(2027)'));
  assert.ok(!yearSrc.match(/>\s*2027\s*</));
  assert.ok(yearSrc.includes('getShio(new Date(year, 6, 1))'));
  assert.ok(yearSrc.includes('t-yp-sheet'));
  assert.ok(yearSrc.includes('handleGridTouchEnd'));

  // TGL-070: buildYearSchedule mencakup 1 Jan - 31 Des (libur, cuti, Islam, acara)
  const { buildYearSchedule } = await import('../src/lib/views.ts');
  const yearGroups = buildYearSchedule(
    2027,
    [
      {
        id: 'ev-s17',
        title: 'Evaluasi Kuartal',
        date: '2027-11-18',
        category: 'work',
        repeat: 'none',
      },
    ],
    {
      region: 'ID',
      showHolidays: true,
      showIslamicNotes: true,
      hijriMethod: 'kemenag',
      hijriOffset: 0,
      maghribRollover: false,
    }
  );
  assert.ok(yearGroups.some((g) => g.holidays.some((h) => h.type === 'national')));
  assert.ok(yearGroups.some((g) => g.holidays.some((h) => h.type === 'cuti')));
  assert.ok(yearGroups.some((g) => g.islamicNotes.length > 0));
  assert.ok(yearGroups.some((g) => g.dateKey === '2027-11-18' && g.events.some((e) => e.id === 'ev-s17')));
  assert.ok(yearGroups.every((g) => g.dateKey.startsWith('2027-')));

  // TGL-071: CalendarViews floating date pill + Shio/Neptu card + edge fade timeline
  const viewsSrc = fs.readFileSync(path.resolve('src/components/CalendarViews.tsx'), 'utf8');
  assert.ok(viewsSrc.includes('t-schedule-float-pill'));
  assert.ok(viewsSrc.includes('t-day-head-card'));
  assert.ok(viewsSrc.includes('t-timeline-fade'));
  assert.ok(viewsSrc.includes('summary.shio'));
  assert.ok(viewsSrc.includes('summary.javanese.neptuTotal'));

  // TGL-072: HolidaysView single-line carousel + auto-hide <> + edge fades
  const holidaysSrc = fs.readFileSync(path.resolve('src/components/HolidaysView.tsx'), 'utf8');
  assert.ok(holidaysSrc.includes('t-pill-carousel'));
  assert.ok(holidaysSrc.includes('t-pill-arrow'));
  assert.ok(holidaysSrc.includes('t-pill-fade'));

  // TGL-073: TaskDescription full-bleed opaque & normalisasi warna hex
  const iconMgrJava = fs.readFileSync(
    path.resolve('android-native/capacitor-java/com/tanggalan/fsw/DynamicDateIconManager.java'),
    'utf8'
  );
  assert.ok(iconMgrJava.includes('applyTaskDescription'));
  assert.ok(iconMgrJava.includes('canvas.drawColor(opaqueBg)'));
  const mainJava = fs.readFileSync(
    path.resolve('android-native/capacitor-java/com/tanggalan/fsw/MainActivity.java'),
    'utf8'
  );
  assert.ok(mainJava.includes('DynamicDateIconManager.applyTaskDescription(this)'));
  const genPy = fs.readFileSync(path.resolve('scripts/generate-daily-palette-icons.py'), 'utf8');
  assert.ok(genPy.includes('normalize_opaque_hex'));
});

test('Sesi 18: Sampah/Sync Otomatis, Drawer Poles & Gear Auto-Hide, Zero Sparkles, Toast Tengah, Year Ringkas', () => {
  // TGL-074 & TGL-005: DeviceSyncView ringkas tanpa daftar panjang email/kalender manual
  const syncSrc = fs.readFileSync(path.resolve('src/components/DeviceSyncView.tsx'), 'utf8');
  assert.ok(!syncSrc.includes('Kalender yang disinkronkan'));
  assert.ok(syncSrc.includes('Sinkron otomatis saat buka app'));
  assert.ok(syncSrc.includes('Sinkronkan sekarang'));

  // TGL-075: AppDrawer tanpa ChevronRight, 1-tap sync, footer terpisah & gear auto-hide
  const drawerSrc = fs.readFileSync(path.resolve('src/components/AppDrawer.tsx'), 'utf8');
  assert.ok(!drawerSrc.includes('ChevronRight'));
  assert.ok(drawerSrc.includes('is-gear-revealed'));
  assert.ok(drawerSrc.includes('t-drawer-footer'));
  assert.ok(drawerSrc.includes('onSyncNow'));

  // TGL-076: Zero Sparkles across src/ + EventAccentIcon menggantikan EMOJI_ACCENTS
  const scanNoSparkles = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanNoSparkles(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        assert.ok(!/\bSparkles\b/.test(text), `Sparkles found in ${full}`);
      }
    }
  };
  scanNoSparkles(path.resolve('src'));

  const modalSrc = fs.readFileSync(path.resolve('src/components/QuickAddModal.tsx'), 'utf8');
  assert.ok(!modalSrc.includes('EMOJI_ACCENTS'));
  assert.ok(modalSrc.includes('EVENT_ACCENT_ICONS'));
  assert.ok(modalSrc.includes('--dot-color'));

  // TGL-077, TGL-078, TGL-079 CSS polish
  const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.ok(css.includes('justify-content: center;'));
  assert.ok(css.includes('border-radius: 32px;'));
  assert.ok(css.includes('border-radius: 22px;'));
  assert.ok(css.includes('.t-year-pills-row'));
  assert.ok(css.includes('t-reminder-add'));

  // TGL-080: YearOverviewView tanpa duplicate year header card / panah <>
  const yearSrc = fs.readFileSync(path.resolve('src/components/YearOverviewView.tsx'), 'utf8');
  assert.ok(!yearSrc.includes('t-year-header-card'));
  assert.ok(yearSrc.includes('t-year-pills-row'));
  assert.ok(yearSrc.includes('t-year-region-pill'));
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('t-topbar-title is-interactive'));
  assert.ok(appSrc.includes('handleQuickDeviceSync'));
});

test('Sesi 19: 4 Widget 100% Solid, Overhaul 1x1 & 3x1 Libur Nasional, Split 4x2 (70:30), Bridge & CI', () => {
  const resRoot = path.resolve('android-native/app/src/main/res');
  const javaWidgets = path.resolve('android-native/capacitor-java/com/tanggalan/fsw/widgets');

  // TGL-081: 100% SOLID (SURFACE_ALPHA = 255, IS_SOLID_BACKGROUND = true, WIDGET_COUNT = 4) & no stroke
  const specJava = fs.readFileSync(path.join(javaWidgets, 'TanggalanWidgetSpec.java'), 'utf8');
  assert.ok(specJava.includes('WIDGET_COUNT = 4'));
  assert.ok(specJava.includes('IS_SOLID_BACKGROUND = true'));
  assert.ok(specJava.includes('SURFACE_ALPHA = 255'));
  assert.ok(specJava.includes('blendOpaque('));
  assert.ok(specJava.includes('0xFFF0F4FB'));
  assert.ok(specJava.includes('0xFF141C2B'));
  const bgRounded = fs.readFileSync(path.join(resRoot, 'drawable', 'widget_bg_rounded.xml'), 'utf8');
  assert.ok(bgRounded.includes('#FFEEF8F8'));
  assert.ok(fs.existsSync(path.join(resRoot, 'drawable', 'widget_bg_solid_light.xml')));
  assert.ok(fs.existsSync(path.join(resRoot, 'drawable', 'widget_bg_solid_dark.xml')));
  for (const fname of fs.readdirSync(path.join(resRoot, 'drawable'))) {
    if (fname.startsWith('widget_') && fname.endsWith('.xml')) {
      const xml = fs.readFileSync(path.join(resRoot, 'drawable', fname), 'utf8');
      assert.ok(!xml.includes('<stroke'), `Drawable ${fname} must remain borderless`);
    }
  }

  // TGL-082: 1x1 Daily widget solid squircle + top pill + no straight top accent band
  const dateIconJava = fs.readFileSync(path.join(javaWidgets, 'DateIconWidgetReceiver.java'), 'utf8');
  assert.ok(dateIconJava.includes('formatMonthShort(now)'));
  assert.ok(dateIconJava.includes('forceOpaque'));
  assert.ok(!dateIconJava.includes('capRect'));

  // TGL-083: 3x1 National Holiday widget + footer strip + bridge sync
  const countJava = fs.readFileSync(path.join(javaWidgets, 'CountdownWidgetReceiver.java'), 'utf8');
  assert.ok(countJava.includes('LIBUR NASIONAL'));
  assert.ok(countJava.includes('resolveFollowingHoliday'));
  assert.ok(countJava.includes('formatYearRegionLabel'));
  assert.ok(countJava.includes('SURFACE_ALPHA'));
  const countXml = fs.readFileSync(path.join(resRoot, 'layout', 'widget_countdown.xml'), 'utf8');
  assert.ok(countXml.includes('widget_countdown_footer_left'));
  assert.ok(countXml.includes('widget_countdown_footer_right'));
  const bridgeSrc = fs.readFileSync(path.resolve('src/lib/nativeBridge.ts'), 'utf8');
  assert.ok(bridgeSrc.includes('followingHolidayTitle'));
  assert.ok(bridgeSrc.includes('followingHolidayDate'));
  assert.ok(bridgeSrc.includes('region?:'));
  const pluginSrc = fs.readFileSync(
    path.resolve('android-native/capacitor-java/com/tanggalan/fsw/TanggalanUpdatePlugin.java'),
    'utf8'
  );
  assert.ok(pluginSrc.includes('saveFollowingHoliday'));

  // TGL-084: 4x2 Split 70:30 + flipped 30:70 + provider + preview + strings + CI registration
  const splitJava = fs.readFileSync(path.join(javaWidgets, 'SplitCalendarWidgetReceiver.java'), 'utf8');
  assert.ok(splitJava.includes('widget_split_calendar_flipped'));
  assert.ok(splitJava.includes('isSplitFlipped'));
  assert.ok(splitJava.includes('SURFACE_ALPHA'));
  assert.ok(splitJava.includes('renderCompactSplitGridBitmap'));
  assert.ok(fs.existsSync(path.join(resRoot, 'layout', 'widget_split_calendar.xml')));
  assert.ok(fs.existsSync(path.join(resRoot, 'layout', 'widget_split_calendar_flipped.xml')));
  assert.ok(fs.existsSync(path.join(resRoot, 'layout', 'widget_preview_split_calendar.xml')));
  const splitPng = path.join(resRoot, 'drawable-nodpi', 'widget_preview_split_calendar.png');
  assert.ok(fs.existsSync(splitPng) && fs.statSync(splitPng).size > 1024);
  const splitInfo = fs.readFileSync(path.join(resRoot, 'xml', 'split_calendar_widget_info.xml'), 'utf8');
  assert.ok(splitInfo.includes('@layout/widget_split_calendar'));
  assert.ok(splitInfo.includes('@layout/widget_preview_split_calendar'));
  assert.ok(splitInfo.includes('@drawable/widget_preview_split_calendar'));
  assert.ok(splitInfo.includes('android:updatePeriodMillis="0"'));
  const stringsXml = fs.readFileSync(path.join(resRoot, 'values', 'strings_widgets.xml'), 'utf8');
  assert.ok(stringsXml.includes('widget_split_calendar_label'));
  assert.ok(stringsXml.includes('widget_split_calendar_desc'));
  const prefsJava = fs.readFileSync(path.join(javaWidgets, 'WidgetPrefs.java'), 'utf8');
  assert.ok(prefsJava.includes('SplitCalendarWidgetReceiver.updateWidgetSync'));
  const monthJava = fs.readFileSync(path.join(javaWidgets, 'MonthlyCalendarWidgetReceiver.java'), 'utf8');
  assert.ok(monthJava.includes('SURFACE_ALPHA'));
  assert.ok(monthJava.includes('blendOpaque('));
  const ciSrc = fs.readFileSync(path.resolve('.github/workflows/build-apk.yml'), 'utf8');
  assert.ok(ciSrc.includes('.widgets.SplitCalendarWidgetReceiver'));
  assert.ok(ciSrc.includes('xml/split_calendar_widget_info.xml'));
  assert.ok(ciSrc.includes('drawable-nodpi/widget_preview_split_calendar.png'));
  assert.ok(ciSrc.includes('layout/widget_split_calendar_flipped.xml'));
});

test('Sesi 20: Kalibrasi Proporsi 4 Widget Solid (1x1, 3x1 Lintas Bulan, Split 4x2, 4x3 Penuh)', () => {
  const resRoot = path.resolve('android-native/app/src/main/res');
  const javaWidgets = path.resolve('android-native/capacitor-java/com/tanggalan/fsw/widgets');

  // TGL-085: 1x1 calibrated pill, hero centerY, sublabel, motif
  const dateIconJava = fs.readFileSync(path.join(javaWidgets, 'DateIconWidgetReceiver.java'), 'utf8');
  assert.ok(dateIconJava.includes('pillTextPaint.setTextSize(94f * safeScale)'));
  assert.ok(dateIconJava.includes('Math.max(310f, Math.min(390f'));
  assert.ok(dateIconJava.includes('float numCenterY = 500f'));
  assert.ok(dateIconJava.includes('subPaint.setTextSize(84f * safeScale)'));
  assert.ok(dateIconJava.includes('836f, 474f, 890f'));

  // TGL-086: 3x1 tightened height + 48dp badge + cross-month following holiday fallback
  const countInfo = fs.readFileSync(path.join(resRoot, 'xml', 'countdown_widget_info.xml'), 'utf8');
  assert.ok(countInfo.includes('android:maxResizeHeight="96dp"'));
  const countXml = fs.readFileSync(path.join(resRoot, 'layout', 'widget_countdown.xml'), 'utf8');
  assert.ok(countXml.includes('android:layout_width="48dp"'));
  assert.ok(countXml.includes('android:layout_height="48dp"'));
  const prefsJava = fs.readFileSync(path.join(javaWidgets, 'WidgetPrefs.java'), 'utf8');
  assert.ok(prefsJava.includes('ID_NATIONAL_HOLIDAYS_2027'));
  assert.ok(prefsJava.includes('Imlek 2578'));

  // TGL-087: Split 4x2 removes hardcoded weightSum="4", dynamic cellH ratio + fallback 0.78f, padX=2f, 12.5sp
  const splitXml = fs.readFileSync(path.join(resRoot, 'layout', 'widget_split_calendar.xml'), 'utf8');
  const splitFlipXml = fs.readFileSync(path.join(resRoot, 'layout', 'widget_split_calendar_flipped.xml'), 'utf8');
  assert.ok(!splitXml.includes('android:weightSum="4"'));
  assert.ok(!splitFlipXml.includes('android:weightSum="4"'));
  assert.ok(splitXml.includes('12.5sp'));
  assert.ok(splitFlipXml.includes('12.5sp'));
  const splitJava = fs.readFileSync(path.join(javaWidgets, 'SplitCalendarWidgetReceiver.java'), 'utf8');
  assert.ok(splitJava.includes('resolveSplitCellHeightRatio'));
  assert.ok(splitJava.includes('final float fallback = 0.78f;'));
  assert.ok(splitJava.includes('final float padX = 2f;'));
  assert.ok(splitJava.includes('split5-r'));

  // TGL-088: Monthly 4x3 padX=2f, gap=7f, dynamic cellH clamped 0.66..0.92 (fallback 0.78), ratio cache key
  const monthJava = fs.readFileSync(path.join(javaWidgets, 'MonthlyCalendarWidgetReceiver.java'), 'utf8');
  assert.ok(monthJava.includes('resolveCellHeightRatio'));
  assert.ok(monthJava.includes('final float padX = 2f;'));
  assert.ok(monthJava.includes('0.66f'));
  assert.ok(monthJava.includes('0.92f'));
  assert.ok(monthJava.includes('0.78f'));
  assert.ok(monthJava.includes('month-r'));
  assert.ok(monthJava.includes('SURFACE_ALPHA'));
});


