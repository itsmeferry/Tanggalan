import React, { useMemo } from 'react';
import { UI_TEXT, type LangCode } from '../data/i18n';
import { getDaySummary, type HijriMethod } from '../lib/calendarMath';

interface IslamicNotesCardProps {
  year: number;
  month: number; // 0-11
  lang: LangCode;
  hijriMethod: HijriMethod;
  hijriOffset: number;
  maghribRollover: boolean;
  onSelectDate: (date: Date) => void;
}

interface IslamicHighlight {
  day: number;
  date: Date;
  label: string;
  tag: string;
  tone: 'normal' | 'fasting' | 'isbat' | 'prohibited' | 'sacred';
}

/**
 * "Catatan Penting Hari Islam" card displayed cleanly below the monthly calendar grid on S01.
 * Dynamically surfaces: 4 Bulan Haram, Sidang Isbat tentative badges, Ayyamul Bidh (13/14/15),
 * Monday-Thursday Sunnah fasting counts, Arafah, Ashura, Syawal, and Tasyrik prohibition notices.
 */
export const IslamicNotesCard: React.FC<IslamicNotesCardProps> = ({
  year,
  month,
  lang,
  hijriMethod,
  hijriOffset,
  maghribRollover,
  onSelectDate,
}) => {
  const t = UI_TEXT[lang];

  const data = useMemo(() => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const sacredMonths = new Set<string>();
    const highlights: IslamicHighlight[] = [];
    const ayyamulDays: number[] = [];
    let monCount = 0;
    let thuCount = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      const s = getDaySummary(dt, hijriMethod, hijriOffset, maghribRollover);

      if (s.hijri.isSacredMonth) {
        sacredMonths.add(s.hijri.monthName);
      }

      if (dt.getDay() === 1 && !s.hijri.isFastingProhibited && s.hijri.month !== 9) monCount++;
      if (dt.getDay() === 4 && !s.hijri.isFastingProhibited && s.hijri.month !== 9) thuCount++;

      if (s.hijri.day >= 13 && s.hijri.day <= 15 && !s.hijri.isFastingProhibited && s.hijri.month !== 9) {
        ayyamulDays.push(d);
      }

      if (s.hijri.isSidangIsbat) {
        highlights.push({
          day: d,
          date: dt,
          label:
            s.hijri.month === 9
              ? 'Awal Ramadan'
              : s.hijri.month === 10
              ? '1 Syawal (Idul Fitri)'
              : '10 Dzulhijjah (Idul Adha)',
          tag: 'Menunggu Sidang Isbat',
          tone: 'isbat',
        });
      }

      for (const ev of s.hijri.events) {
        const isProhibited = s.hijri.isFastingProhibited && ev.includes('Tasyrik');
        if (isProhibited || ['Tahun Baru Hijriah', "Tasu'a", 'Asyura', 'Maulid Nabi Muhammad SAW', "Isra' Mi'raj", "Nisfu Sya'ban", "Nuzulul Qur'an", 'Hari Tarwiyah', 'Hari Arafah'].includes(ev)) {
          highlights.push({
            day: d,
            date: dt,
            label: ev,
            tag: `${s.hijri.day} ${s.hijri.monthName}`,
            tone: isProhibited ? 'prohibited' : ev.includes('Tasu') || ev.includes('Asyura') || ev.includes('Arafah') || ev.includes('Tarwiyah') ? 'fasting' : 'normal',
          });
        }
      }

      if (s.hijri.month === 10 && s.hijri.day === 2) {
        highlights.push({
          day: d,
          date: dt,
          label: 'Mulai Puasa Sunnah Syawal (6 hari)',
          tag: `2–7 ${s.hijri.monthName}`,
          tone: 'fasting',
        });
      }
    }

    return {
      sacredMonths: Array.from(sacredMonths),
      highlights: highlights.slice(0, 8),
      ayyamulDays,
      monCount,
      thuCount,
    };
  }, [year, month, hijriMethod, hijriOffset, maghribRollover]);

  const toneStyle = (tone: IslamicHighlight['tone']) => {
    switch (tone) {
      case 'prohibited':
        return { backgroundColor: 'var(--t-holiday-chip)', color: 'var(--t-holiday-ink)' };
      case 'isbat':
        return { backgroundColor: 'var(--t-cuti-chip)', color: 'var(--t-cuti-ink)' };
      case 'fasting':
        return { backgroundColor: 'var(--t-fasting-chip)', color: 'var(--t-fasting-ink)' };
      default:
        return { backgroundColor: 'var(--t-surface)', color: 'var(--t-on-surface)' };
    }
  };

  return (
    <section className="t-card mt-4 flex flex-col gap-3" aria-label={t.islamicNotesTitle}>
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <h2 className="font-display font-bold text-sm">{t.islamicNotesTitle}</h2>
        <span className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
          {data.monCount} Senin · {data.thuCount} Kamis
          {data.ayyamulDays.length > 0 ? ` · Ayyamul Bidh tgl ${data.ayyamulDays.join(', ')}` : ''}
        </span>
      </div>

      {data.sacredMonths.length > 0 && (
        <div
          className="t-card-tonal text-xs font-medium"
          style={{
            backgroundColor: 'var(--t-primary-container)',
            color: 'var(--t-on-primary-container)',
          }}
        >
          Bulan Haram (4 bulan mulia): <strong>{data.sacredMonths.join(', ')}</strong> — dianjurkan memperbanyak amal kebaikan.
        </div>
      )}

      {data.highlights.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {data.highlights.map((item, idx) => (
            <button
              key={`${item.day}-${item.label}-${idx}`}
              type="button"
              className="t-card-tonal border-0 cursor-pointer text-left flex items-center gap-3"
              style={toneStyle(item.tone)}
              onClick={() => onSelectDate(item.date)}
            >
              <span className="font-display font-extrabold text-lg tabular-nums min-w-[28px]">
                {String(item.day).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <div className="font-display font-bold text-xs leading-snug">{item.label}</div>
                <div className="text-[11px] opacity-80">{item.tag}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
          Puasa sunnah rutin bulan ini: Senin–Kamis serta Ayyamul Bidh (tanggal 13, 14, 15 Hijriah).
        </p>
      )}
    </section>
  );
};
