import React from 'react';
import type { PaletteDefinition } from '../data/palettes';

interface RegionalMotifProps {
  palette: PaletteDefinition;
  size?: number;
}

/**
 * Subtle 2×2 Flat UI regional motif tile inspired by each Nusantara month palette.
 * Pure geometric inline SVG — zero clutter, zero low-opacity ghost wordmarks.
 */
export const RegionalMotif: React.FC<RegionalMotifProps> = ({ palette, size = 84 }) => {
  const c1 = palette.primary;
  const c2 = palette.secondary;
  const c3 = palette.tertiary;
  const bg = palette.primaryContainer;

  const renderMonthTiles = () => {
    switch (palette.code) {
      case '01': // Jawa Timur / Malang: Bromo, Tugu, Topeng, Apel
        return (
          <>
            <path d="M8 42 L24 18 L40 42 Z" fill={c1} opacity="0.82" />
            <circle cx="24" cy="14" r="5" fill={c2} />
            <circle cx="72" cy="28" r="14" fill={c2} opacity="0.88" />
            <rect x="69" y="10" width="6" height="8" rx="3" fill={c1} />
            <rect x="18" y="60" width="12" height="28" rx="4" fill={c3} />
            <polygon points="24,54 32,64 16,64" fill={c1} />
            <path d="M56 76 C56 62, 88 62, 88 76 C88 86, 56 86, 56 76 Z" fill={c1} opacity="0.72" />
            <circle cx="66" cy="74" r="3" fill={bg} />
            <circle cx="78" cy="74" r="3" fill={bg} />
          </>
        );
      case '02': // Sumbar: Rumah Gadang, Songket, Jam Gadang, Pucuk Rebung
        return (
          <>
            <path d="M8 38 Q16 14 24 30 Q32 14 40 38 Z" fill={c1} opacity="0.85" />
            <rect x="12" y="38" width="24" height="6" rx="2" fill={c2} />
            <polygon points="72,12 86,26 72,40 58,26" fill={c2} opacity="0.85" />
            <polygon points="72,18 80,26 72,34 64,26" fill={c1} />
            <rect x="18" y="60" width="12" height="28" rx="2" fill={c1} opacity="0.75" />
            <circle cx="24" cy="68" r="3.5" fill={bg} />
            <path d="M56 88 L72 58 L88 88 Z" fill={c3} opacity="0.85" />
          </>
        );
      case '03': // Bali: Candi Bentar, Canang Sari, Ombak, Awan Barong
        return (
          <>
            <path d="M12 42 L20 14 L20 42 Z M36 42 L28 14 L28 42 Z" fill={c1} opacity="0.85" />
            <circle cx="72" cy="26" r="12" fill={c2} opacity="0.8" />
            <circle cx="72" cy="26" r="5" fill={bg} />
            <path d="M8 74 Q16 62 24 74 T40 74" fill="none" stroke={c1} strokeWidth="5" strokeLinecap="round" />
            <path d="M56 76 Q64 64 72 76 T88 76" fill="none" stroke={c3} strokeWidth="5" strokeLinecap="round" />
          </>
        );
      case '04': // Jateng & DIY: Borobudur, Kawung, Gunungan
        return (
          <>
            <rect x="10" y="34" width="28" height="8" rx="2" fill={c1} opacity="0.85" />
            <rect x="14" y="25" width="20" height="8" rx="2" fill={c2} opacity="0.85" />
            <circle cx="24" cy="18" r="5" fill={c1} />
            <ellipse cx="72" cy="18" rx="5" ry="9" fill={c3} opacity="0.8" />
            <ellipse cx="72" cy="34" rx="5" ry="9" fill={c3} opacity="0.8" />
            <ellipse cx="64" cy="26" rx="9" ry="5" fill={c1} opacity="0.7" />
            <ellipse cx="80" cy="26" rx="9" ry="5" fill={c1} opacity="0.7" />
            <path d="M24 54 Q38 72 24 88 Q10 72 24 54 Z" fill={c2} opacity="0.88" />
            <path d="M56 84 L84 56" stroke={c1} strokeWidth="5" strokeLinecap="round" />
            <path d="M62 88 L88 62" stroke={c3} strokeWidth="5" strokeLinecap="round" />
          </>
        );
      case '08': // Kemerdekaan RI: Merah Putih, Sayap, Bintang
        return (
          <>
            <rect x="10" y="16" width="28" height="12" rx="3" fill={c1} />
            <rect x="10" y="28" width="28" height="12" rx="3" fill="#FFFFFF" />
            <polygon points="72,14 75,23 84,23 77,28 80,37 72,32 64,37 67,28 60,23 69,23" fill={c3} />
            <path d="M12 72 Q24 56 38 72" fill="none" stroke={c2} strokeWidth="5" strokeLinecap="round" />
            <path d="M56 76 L68 62 L78 70 L88 58" fill="none" stroke={c1} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      default: // Clean harmonized 2x2 Nusantara geometric tiles
        return (
          <>
            <circle cx="24" cy="26" r="13" fill={c1} opacity="0.82" />
            <circle cx="24" cy="26" r="5" fill={bg} />
            <rect x="58" y="13" width="26" height="26" rx="8" fill={c2} opacity="0.84" />
            <path d="M11 84 L24 58 L37 84 Z" fill={c3} opacity="0.86" />
            <path d="M57 74 Q64 58 72 74 T87 74" fill="none" stroke={c1} strokeWidth="5" strokeLinecap="round" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
      style={{
        borderRadius: 20,
        backgroundColor: palette.primaryContainer,
        opacity: 0.92,
      }}
    >
      {renderMonthTiles()}
    </svg>
  );
};
