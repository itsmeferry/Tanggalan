import React, { useMemo, useState } from 'react';
import { formatDateKey, getLongWeekends, parseDateKey, type HolidayRegion } from '../data/holidays';
import { MONTH_NAMES, UI_TEXT, type LangCode } from '../data/i18n';
import {
  addDays,
  calculateSelamatan,
  countWorkingDays,
  diffDays,
  getDaySummary,
  type HijriMethod,
} from '../lib/calendarMath';

interface CalculatorsViewProps {
  lang: LangCode;
  region: HolidayRegion;
  hijriMethod: HijriMethod;
  onJumpToDate: (date: Date) => void;
}

const JODOH_MEANINGS: { mod: number; name: string; desc: string }[] = [
  { mod: 1, name: 'Pegat', desc: 'Perlu saling menjaga komunikasi dan kelapangan hati.' },
  { mod: 2, name: 'Ratu', desc: 'Dihormati lingkungan, serasi, dan membawa wibawa.' },
  { mod: 3, name: 'Jodoh', desc: 'Cocok lahir batin dan mampu saling melengkapi.' },
  { mod: 4, name: 'Topo', desc: 'Di awal perlu kesabaran, kemudian memetik kebahagiaan.' },
  { mod: 5, name: 'Tinari', desc: 'Mudah rezeki dan penuh kegembiraan bersama.' },
  { mod: 6, name: 'Padu', desc: 'Dinamis; belajar mengalah memperkuat keharmonisan.' },
  { mod: 7, name: 'Sujanan', desc: 'Perlu membangun kepercayaan dan keterbukaan.' },
  { mod: 0, name: 'Pesthi', desc: 'Rukun, tenang, dan langgeng hingga usia senja.' },
];

export const CalculatorsView: React.FC<CalculatorsViewProps> = ({
  lang,
  region,
  hijriMethod,
  onJumpToDate,
}) => {
  const t = UI_TEXT[lang];
  const [diffStart, setDiffStart] = useState('2027-01-01');
  const [diffEnd, setDiffEnd] = useState('2027-03-10');

  const [addBase, setAddBase] = useState('2027-01-01');
  const [addDelta, setAddDelta] = useState(35);

  const [workStart, setWorkStart] = useState('2027-03-01');
  const [workEnd, setWorkEnd] = useState('2027-03-31');
  const [exSat, setExSat] = useState(true);
  const [exSun, setExSun] = useState(true);
  const [exNat, setExNat] = useState(true);
  const [exCuti, setExCuti] = useState(true);

  const [birthDate, setBirthDate] = useState('1992-08-17');
  const [partnerDate, setPartnerDate] = useState('1995-05-12');
  const [selamatanBase, setSelamatanBase] = useState('2027-01-01');

  const daysDifference = useMemo(
    () => diffDays(parseDateKey(diffStart), parseDateKey(diffEnd)),
    [diffStart, diffEnd]
  );

  const addedDate = useMemo(
    () => addDays(parseDateKey(addBase), Number.isFinite(addDelta) ? addDelta : 0),
    [addBase, addDelta]
  );
  const addedSummary = useMemo(
    () => getDaySummary(addedDate, hijriMethod),
    [addedDate, hijriMethod]
  );

  const workResult = useMemo(
    () =>
      countWorkingDays(
        parseDateKey(workStart),
        parseDateKey(workEnd),
        exSat,
        exSun,
        exNat,
        exCuti
      ),
    [workStart, workEnd, exSat, exSun, exNat, exCuti]
  );

  const ageAndWeton = useMemo(() => {
    const bd = parseDateKey(birthDate);
    const now = new Date();
    let years = now.getFullYear() - bd.getFullYear();
    let months = now.getMonth() - bd.getMonth();
    let days = now.getDate() - bd.getDate();
    if (days < 0) {
      months -= 1;
      const prevDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      days += prevDays;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    const nextBday = new Date(now.getFullYear(), bd.getMonth(), bd.getDate());
    if (nextBday < now) nextBday.setFullYear(now.getFullYear() + 1);
    const daysToNext = Math.max(0, diffDays(now, nextBday));

    const sumA = getDaySummary(bd, hijriMethod);
    const sumB = getDaySummary(parseDateKey(partnerDate), hijriMethod);
    const totalNeptu = sumA.javanese.neptuTotal + sumB.javanese.neptuTotal;
    const match = JODOH_MEANINGS.find((j) => j.mod === totalNeptu % 8) ?? JODOH_MEANINGS[0];

    return { years: Math.max(0, years), months, days, daysToNext, sumA, sumB, totalNeptu, match };
  }, [birthDate, partnerDate, hijriMethod]);

  const selamatanList = useMemo(
    () => calculateSelamatan(parseDateKey(selamatanBase), hijriMethod),
    [selamatanBase, hijriMethod]
  );

  const longWeekends2027 = useMemo(() => getLongWeekends(2027, region), [region]);

  const fmtShort = (d: Date) =>
    `${d.getDate()} ${MONTH_NAMES[lang][d.getMonth()]} ${d.getFullYear()}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Card 1: Date Difference */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">{t.dateDiff}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-diff-start" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Mulai
              </label>
              <input id="calc-diff-start" type="date" className="t-input tabular-nums" value={diffStart} onChange={(e) => setDiffStart(e.target.value)} />
            </div>
            <div>
              <label htmlFor="calc-diff-end" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Sampai
              </label>
              <input id="calc-diff-end" type="date" className="t-input tabular-nums" value={diffEnd} onChange={(e) => setDiffEnd(e.target.value)} />
            </div>
          </div>
          <div className="t-card-tonal flex items-baseline justify-between gap-3">
            <span className="font-display font-extrabold text-3xl tabular-nums" style={{ color: 'var(--t-primary)' }}>
              {Math.abs(daysDifference)} hari
            </span>
            <span className="text-xs tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
              {Math.floor(Math.abs(daysDifference) / 7)} minggu {Math.abs(daysDifference) % 7} hari
            </span>
          </div>
        </section>

        {/* Card 2: Add / Subtract Days */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">{t.addSubtract}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-add-base" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Tanggal Awal
              </label>
              <input id="calc-add-base" type="date" className="t-input tabular-nums" value={addBase} onChange={(e) => setAddBase(e.target.value)} />
            </div>
            <div>
              <label htmlFor="calc-add-delta" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Hari (+/-)
              </label>
              <input id="calc-add-delta" type="number" className="t-input tabular-nums" value={addDelta} onChange={(e) => setAddDelta(Number(e.target.value))} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {[35, 40, 100, -35].map((preset) => (
              <button
                key={preset}
                type="button"
                className={`t-option-pill ${addDelta === preset ? 'is-active-tonal' : ''}`}
                style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.78rem' }}
                onClick={() => setAddDelta(preset)}
              >
                {preset > 0 ? `+${preset}` : preset} hari
              </button>
            ))}
          </div>
          <button type="button" className="t-card-tonal text-left cursor-pointer border-0 w-full" onClick={() => onJumpToDate(addedDate)}>
            <div className="font-display font-bold text-lg tabular-nums" style={{ color: 'var(--t-primary)' }}>
              {fmtShort(addedDate)}
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
              {addedSummary.javanese.weton} · {addedSummary.hijri.day} {addedSummary.hijri.monthName} {addedSummary.hijri.year}
            </div>
          </button>
        </section>

        {/* Card 3: Age & Cek Weton / Jodoh Neptu */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">
            {t.ageCalc} &amp; {t.cekWeton}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-birth" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Tanggal Lahir
              </label>
              <input id="calc-birth" type="date" className="t-input tabular-nums" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
            </div>
            <div>
              <label htmlFor="calc-partner" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Pasangan (opsional)
              </label>
              <input id="calc-partner" type="date" className="t-input tabular-nums" value={partnerDate} onChange={(e) => setPartnerDate(e.target.value)} />
            </div>
          </div>

          <div className="t-card-tonal flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display font-extrabold text-xl tabular-nums" style={{ color: 'var(--t-primary)' }}>
                {ageAndWeton.years} thn {ageAndWeton.months} bln {ageAndWeton.days} hr
              </span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
                Ultah {ageAndWeton.daysToNext} hr lagi
              </span>
            </div>
            <div className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
              Weton: <strong>{ageAndWeton.sumA.javanese.weton}</strong> (Neptu {ageAndWeton.sumA.javanese.neptuTotal}) · {ageAndWeton.sumA.shio} · {ageAndWeton.sumA.zodiac}
            </div>
          </div>

          <div className="t-card-tonal flex flex-col gap-1" style={{ backgroundColor: 'var(--t-primary-container)', color: 'var(--t-on-primary-container)' }}>
            <div className="text-xs font-semibold tabular-nums">
              Kecocokan: {ageAndWeton.sumA.javanese.weton} + {ageAndWeton.sumB.javanese.weton} (Neptu {ageAndWeton.totalNeptu})
            </div>
            <div className="font-display font-bold text-sm">{ageAndWeton.match.name}</div>
            <div className="text-xs opacity-85">{ageAndWeton.match.desc}</div>
          </div>
        </section>

        {/* Card 4: Working Days Calculator */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">{t.workingDays}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-work-start" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Mulai
              </label>
              <input id="calc-work-start" type="date" className="t-input tabular-nums" value={workStart} onChange={(e) => setWorkStart(e.target.value)} />
            </div>
            <div>
              <label htmlFor="calc-work-end" className="block text-xs font-medium mb-1" style={{ color: 'var(--t-on-surface-muted)' }}>
                Sampai
              </label>
              <input id="calc-work-end" type="date" className="t-input tabular-nums" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Kecuali Sabtu', active: exSat, toggle: () => setExSat(!exSat) },
              { label: 'Kecuali Minggu', active: exSun, toggle: () => setExSun(!exSun) },
              { label: 'Libur Nasional', active: exNat, toggle: () => setExNat(!exNat) },
              { label: 'Cuti Bersama', active: exCuti, toggle: () => setExCuti(!exCuti) },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                className={`t-option-pill ${opt.active ? 'is-active' : ''}`}
                style={{ minHeight: 36, padding: '6px 14px', fontSize: '0.78rem' }}
                onClick={opt.toggle}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="t-card-tonal flex items-baseline justify-between gap-3">
            <span className="font-display font-extrabold text-3xl tabular-nums" style={{ color: 'var(--t-primary)' }}>
              {workResult.workingDays} hari kerja
            </span>
            <span className="text-xs tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
              {workResult.excludedDays} libur dari {workResult.totalCalendarDays}
            </span>
          </div>
        </section>

        {/* Card 5: Selamatan / Memorial Calculator */}
        <section className="t-card flex flex-col gap-4 md:col-span-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-display font-bold text-base">{t.selamatanCalc}</h2>
            <input
              id="calc-selamatan-base"
              type="date"
              aria-label="Tanggal wafat / geblag"
              className="t-input tabular-nums"
              style={{ maxWidth: 180 }}
              value={selamatanBase}
              onChange={(e) => setSelamatanBase(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {selamatanList.map((m) => (
              <button
                key={m.label}
                type="button"
                className="t-card-tonal flex flex-col gap-1 text-left border-0 cursor-pointer w-full"
                onClick={() => onJumpToDate(m.date)}
              >
                <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--t-primary)' }}>
                  {fmtShort(m.date)}
                </div>
                <div className="font-display font-bold text-xs">{m.label}</div>
                <div className="text-[11px]" style={{ color: 'var(--t-on-surface-muted)' }}>
                  {m.weton} · {m.hijriText}
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Long Weekend summary strip */}
      <section className="t-card flex flex-col gap-3">
        <h2 className="font-display font-bold text-base">
          {t.longWeekends} 2027 · Wilayah {region}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {longWeekends2027.map((lw, idx) => (
            <button
              key={`${lw.start}-${lw.end}-${idx}`}
              type="button"
              className="t-card-tonal text-left border-0 cursor-pointer flex flex-col gap-1"
              onClick={() => onJumpToDate(parseDateKey(lw.start))}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display font-extrabold text-lg tabular-nums" style={{ color: 'var(--t-primary)' }}>
                  {lw.days} Hari
                </span>
                <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--t-on-surface-muted)' }}>
                  {fmtShort(parseDateKey(lw.start)).replace(' 2027', '')} – {fmtShort(parseDateKey(lw.end)).replace(' 2027', '')}
                </span>
              </div>
              <div className="font-display font-semibold text-sm">{lw.title}</div>
              {lw.takeLeave && (
                <div className="text-xs" style={{ color: 'var(--t-secondary)' }}>
                  Saran ambil cuti: {formatDateKey(parseDateKey(lw.takeLeave))}
                </div>
              )}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
