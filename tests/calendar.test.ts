import assert from 'node:assert/strict';
import test from 'node:test';
import { getHolidaysForDate, getLongWeekends } from '../src/data/holidays';
import { PALETTES } from '../src/data/palettes';
import {
  calculateSelamatan,
  countWorkingDays,
  diffDays,
  getDaySummary,
} from '../src/lib/calendarMath';
import { getEventsForDate, parseNaturalLanguageEvent } from '../src/lib/events';
import { buildLauncherIconSvgString, buildMonochromeIconSvgString } from '../src/lib/icons';

test('Indonesian National Holidays 2027 (SKB 3 Menteri) accuracy', () => {
  assert.equal(getHolidaysForDate('2027-01-01')[0].name, 'Tahun Baru Masehi');
  assert.equal(getHolidaysForDate('2027-02-05')[0].type, 'cuti');
  assert.equal(getHolidaysForDate('2027-02-06')[0].type, 'national');
  assert.equal(getHolidaysForDate('2027-03-10')[0].name, 'Hari Raya Idul Fitri 1448 H');
  assert.equal(getHolidaysForDate('2027-05-17')[0].name, 'Hari Raya Idul Adha 1448 H');
  assert.equal(getHolidaysForDate('2027-08-17')[0].type, 'national');
  assert.equal(getHolidaysForDate('2027-12-26')[0].type, 'national');
  assert.ok(getLongWeekends(2027).length >= 5, 'Should detect 2027 long weekends');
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
  // Historical anchor: 17 Agustus 1945 = Jumat Legi
  const ri45 = getDaySummary(new Date(1945, 7, 17), 'kemenag');
  assert.equal(ri45.javanese.weton, 'Jumat Legi');
  assert.equal(ri45.javanese.neptuTotal, 6 + 5);

  // Single-line compact label MUST NOT contain "H" suffix
  assert.ok(!ri45.compactCellLabel.includes(' H'));
  assert.match(ri45.compactCellLabel, /^\d+ (Legi|Pahing|Pon|Wage|Kliwon)$/);
});

test('14 Dynamic palettes and exact adaptive SVG icons', () => {
  assert.equal(PALETTES.length, 14);
  for (const p of PALETTES) {
    const svg = buildLauncherIconSvgString(p);
    assert.ok(svg.includes('rx="280"'));
    assert.ok(svg.includes(p.primary));
    assert.ok(svg.includes(p.surface));
  }
  const mono = buildMonochromeIconSvgString('#FFFFFF');
  assert.ok(mono.includes('id="cutouts"'));
  assert.ok(mono.includes('rx="280"'));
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
