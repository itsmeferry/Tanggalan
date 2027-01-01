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
  calendarMeta,
  eventColor,
  eventOnColor,
  getEventsForDate,
  groupTrashByDaysRemaining,
  parseIcsEvents,
  parseNaturalLanguageEvent,
  purgeExpiredTrash,
  setCalendarRegistry,
  trashDaysRemaining,
  DEFAULT_CALENDARS,
} from '../src/lib/events';
import { MELAR, rubberBandCollapse, settleCollapseTarget, stretchProgress } from '../src/lib/collapse';
import { buildLauncherIconSvgString, buildMonochromeIconSvgString } from '../src/lib/icons';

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
  assert.equal(pkg.version, '0.0.9-alpha');

  const gradle = fs.readFileSync(path.resolve('android-native/app/build.gradle.kts'), 'utf8');
  assert.ok(gradle.includes('versionName = "0.0.9-alpha"'));
  assert.ok(gradle.includes('versionCode = 11'));

  const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsView.tsx'), 'utf8');
  const appVersionSrc = fs.readFileSync(path.resolve('src/lib/appVersion.ts'), 'utf8');
  assert.ok(appVersionSrc.includes("export const APP_VERSION_NAME = '0.0.9-alpha'"));
  assert.ok(settingsSrc.includes('APP_VERSION_NAME'));
  // Ensure JSX never renders a versionCode literal value
  assert.ok(!settingsSrc.match(/versionCode\s*[:=]\s*\d+/));

  // Verify Tanggalan Android adaptive, monochrome, splash & 31 live daily icons are present
  for (const rel of [
    'android-native/app/src/main/res/values/ic_launcher_background.xml',
    'android-native/app/src/main/res/drawable/ic_launcher_foreground.xml',
    'android-native/app/src/main/res/drawable/ic_launcher_monochrome.xml',
    'android-native/app/src/main/res/drawable/ic_launcher_background.png',
    'android-native/app/src/main/res/drawable/splash.xml',
    'android-native/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    'android-native/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    'android-native/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
    'android-native/app/src/main/res/mipmap-xxxhdpi/ic_launcher_background.png',
    'android-native/app/src/main/java/com/tanggalan/fsw/DynamicDateIconManager.kt',
    'android-native/app/src/main/java/com/tanggalan/fsw/DateIconReceiver.kt',
    'android-native/app/src/main/java/com/tanggalan/fsw/DateIconMidnightWorker.kt',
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
  const manifest = fs.readFileSync(
    path.resolve('android-native/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.equal((manifest.match(/<activity-alias/g) || []).length, 31);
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
  assert.equal(eventOnColor(multi), '#1B1D2E');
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
