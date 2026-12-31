import React, { useMemo, useState } from 'react';
import { formatDateKey, getLongWeekends, parseDateKey } from '../data/holidays';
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
  hijriMethod: HijriMethod;
  onJumpToDate: (date: Date) => void;
}

export const CalculatorsView: React.FC<CalculatorsViewProps> = ({
  lang,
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

  const selamatanList = useMemo(
    () => calculateSelamatan(parseDateKey(selamatanBase), hijriMethod),
    [selamatanBase, hijriMethod]
  );

  const longWeekends2027 = useMemo(() => getLongWeekends(2027), []);

  const fmtShort = (d: Date) =>
    `${d.getDate()} ${MONTH_NAMES[lang][d.getMonth()]} ${d.getFullYear()}`;

  return (
    <div className="flex flex-col gap-6">
      {/* 2x2 Flat UI Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Card 1: Date Difference */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">{t.dateDiff}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="diff-start"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--t-on-surface-muted)' }}
              >
                Mulai
              </label>
              <input
                id="diff-start"
                type="date"
                className="t-input tabular-nums"
                value={diffStart}
                onChange={(e) => setDiffStart(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="diff-end"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--t-on-surface-muted)' }}
              >
                Sampai
              </label>
              <input
                id="diff-end"
                type="date"
                className="t-input tabular-nums"
                value={diffEnd}
                onChange={(e) => setDiffEnd(e.target.value)}
              />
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
              <label
                htmlFor="add-base"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--t-on-surface-muted)' }}
              >
                Tanggal Awal
              </label>
              <input
                id="add-base"
                type="date"
                className="t-input tabular-nums"
                value={addBase}
                onChange={(e) => setAddBase(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="add-delta"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--t-on-surface-muted)' }}
              >
                Hari (+/-)
              </label>
              <input
                id="add-delta"
                type="number"
                className="t-input tabular-nums"
                value={addDelta}
                onChange={(e) => setAddDelta(Number(e.target.value))}
              />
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
          <button
            type="button"
            className="t-card-tonal text-left cursor-pointer border-0 w-full"
            onClick={() => onJumpToDate(addedDate)}
          >
            <div className="font-display font-bold text-lg tabular-nums" style={{ color: 'var(--t-primary)' }}>
              {fmtShort(addedDate)}
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
              {addedSummary.javanese.weton} · {addedSummary.hijri.day} {addedSummary.hijri.monthName}{' '}
              {addedSummary.hijri.year}
            </div>
          </button>
        </section>

        {/* Card 3: Working Days Calculator */}
        <section className="t-card flex flex-col gap-4">
          <h2 className="font-display font-bold text-base">{t.workingDays}</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="work-start"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--t-on-surface-muted)' }}
              >
                Mulai
              </label>
              <input
                id="work-start"
                type="date"
                className="t-input tabular-nums"
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="work-end"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--t-on-surface-muted)' }}
              >
                Sampai
              </label>
              <input
                id="work-end"
                type="date"
                className="t-input tabular-nums"
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
              />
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

        {/* Card 4: Selamatan / Memorial Calculator */}
        <section className="t-card flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-bold text-base">{t.selamatanCalc}</h2>
            <input
              type="date"
              aria-label="Tanggal wafat / geblag"
              className="t-input tabular-nums"
              style={{ maxWidth: 168 }}
              value={selamatanBase}
              onChange={(e) => setSelamatanBase(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
            {selamatanList.map((m) => (
              <button
                key={m.label}
                type="button"
                className="t-card-tonal flex items-center justify-between gap-2 text-left border-0 cursor-pointer w-full"
                onClick={() => onJumpToDate(m.date)}
              >
                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm">{m.label}</div>
                  <div className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
                    {m.weton} · {m.hijriText}
                  </div>
                </div>
                <div className="text-xs font-semibold tabular-nums shrink-0" style={{ color: 'var(--t-primary)' }}>
                  {fmtShort(m.date)}
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Long Weekend Recommendations 2027 */}
      <section className="t-card flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display font-bold text-lg">{t.longWeekends}</h2>
          <span className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
            SKB 3 Menteri No. 1205/2026
          </span>
        </div>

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
                  {fmtShort(parseDateKey(lw.start)).replace(' 2027', '')} –{' '}
                  {fmtShort(parseDateKey(lw.end)).replace(' 2027', '')}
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
