export interface PaletteDefinition {
  code: string;
  monthIndex: number | null; // 0-11 for months 01-12, null for 00/13
  name: string;
  region: string;
  primary: string;
  primaryContainer: string;
  secondary: string;
  tertiary: string;
  surface: string;
  onSurface: string;
  dot1: string;
  dot2: string;
  dot3: string;
  motifs: string[];
}

export type GlobalThemeId =
  | 'nusantara'
  | 'material_you'
  | 'harmoni_tropis'
  | 'monokrom_zen'
  | 'pastel_ringan'
  | 'burgundy';

export const PALETTES: PaletteDefinition[] = [
  {
    code: '00',
    monthIndex: null,
    name: 'Default Teal',
    region: 'Global Accent',
    primary: '#006A6A',
    primaryContainer: '#CCF4F3',
    secondary: '#D97706',
    tertiary: '#F59E0B',
    surface: '#F2FBFB',
    onSurface: '#0E1F24',
    dot1: '#0F766E',
    dot2: '#D97706',
    dot3: '#F59E0B',
    motifs: ['Neutral Geometry', 'Radial Harmony', 'Horizon Line', 'Layered Waves'],
  },
  {
    code: '01',
    monthIndex: 0,
    name: 'Jan · Jawa Timur',
    region: 'Jawa Timur / Malang',
    primary: '#1E40AF',
    primaryContainer: '#DBEAFE',
    secondary: '#F59E0B',
    tertiary: '#0EA5E9',
    surface: '#F4F7FF',
    onSurface: '#111827',
    dot1: '#1E40AF',
    dot2: '#F59E0B',
    dot3: '#0EA5E9',
    motifs: ['Topeng Malangan', 'Gunung Bromo', 'Tugu Malang', 'Apel'],
  },
  {
    code: '02',
    monthIndex: 1,
    name: 'Feb · Sumatera Barat',
    region: 'Sumatera Barat',
    primary: '#9F1239',
    primaryContainer: '#FFE4E6',
    secondary: '#CA8A04',
    tertiary: '#BE123C',
    surface: '#FFF5F6',
    onSurface: '#1F1215',
    dot1: '#9F1239',
    dot2: '#CA8A04',
    dot3: '#BE123C',
    motifs: ['Rumah Gadang', 'Songket Minang', 'Jam Gadang', 'Pucuk Rebung'],
  },
  {
    code: '03',
    monthIndex: 2,
    name: 'Mar · Bali',
    region: 'Bali',
    primary: '#0F766E',
    primaryContainer: '#CCFBF1',
    secondary: '#EA580C',
    tertiary: '#D97706',
    surface: '#F2FBF9',
    onSurface: '#10201E',
    dot1: '#0F766E',
    dot2: '#EA580C',
    dot3: '#D97706',
    motifs: ['Candi Bentar', 'Canang Sari', 'Ombak', 'Awan Barong'],
  },
  {
    code: '04',
    monthIndex: 3,
    name: 'Apr · Jawa Tengah',
    region: 'Jawa Tengah & DIY',
    primary: '#78350F',
    primaryContainer: '#FEF3C7',
    secondary: '#B45309',
    tertiary: '#0D9488',
    surface: '#FCF8F2',
    onSurface: '#231910',
    dot1: '#78350F',
    dot2: '#B45309',
    dot3: '#0D9488',
    motifs: ['Candi Borobudur', 'Batik Kawung', 'Gunungan Wayang', 'Batik Parang'],
  },
  {
    code: '05',
    monthIndex: 4,
    name: 'Mei · Kalimantan',
    region: 'Kalimantan / Dayak',
    primary: '#166534',
    primaryContainer: '#DCFCE7',
    secondary: '#DC2626',
    tertiary: '#EAB308',
    surface: '#F3FAF5',
    onSurface: '#122017',
    dot1: '#166534',
    dot2: '#DC2626',
    dot3: '#EAB308',
    motifs: ['Perisai Talawang', 'Motif Aso', 'Rumah Betang', 'Enggang'],
  },
  {
    code: '06',
    monthIndex: 5,
    name: 'Jun · DKI Jakarta',
    region: 'DKI Jakarta / Betawi',
    primary: '#C2410C',
    primaryContainer: '#FFEDD5',
    secondary: '#0284C7',
    tertiary: '#FACC15',
    surface: '#FFF7F2',
    onSurface: '#24140D',
    dot1: '#C2410C',
    dot2: '#0284C7',
    dot3: '#FACC15',
    motifs: ['Monas', 'Ondel-ondel', 'Gigi Balang', 'Kembang Kelapa'],
  },
  {
    code: '07',
    monthIndex: 6,
    name: 'Jul · Sulawesi Selatan',
    region: 'Sulawesi Selatan',
    primary: '#1D4ED8',
    primaryContainer: '#DBEAFE',
    secondary: '#B91C1C',
    tertiary: '#D97706',
    surface: '#F3F6FF',
    onSurface: '#111827',
    dot1: '#1D4ED8',
    dot2: '#B91C1C',
    dot3: '#D97706',
    motifs: ['Kapal Phinisi', 'Rumah Tongkonan', 'Ombak Makassar', 'Layar Segitiga'],
  },
  {
    code: '08',
    monthIndex: 7,
    name: 'Agu · Kemerdekaan RI',
    region: 'Kemerdekaan RI',
    primary: '#B91C1C',
    primaryContainer: '#FEE2E2',
    secondary: '#E11D48',
    tertiary: '#F59E0B',
    surface: '#FFF5F5',
    onSurface: '#1F1111',
    dot1: '#B91C1C',
    dot2: '#E11D48',
    dot3: '#F59E0B',
    motifs: ['Merah Putih', 'Sayap Garuda', 'Bintang Emas', 'Peta Nusantara'],
  },
  {
    code: '09',
    monthIndex: 8,
    name: 'Sep · NTT',
    region: 'Nusa Tenggara Timur',
    primary: '#92400E',
    primaryContainer: '#FEF3C7',
    secondary: '#1E3A8A',
    tertiary: '#D97706',
    surface: '#FDF7F0',
    onSurface: '#22180E',
    dot1: '#92400E',
    dot2: '#1E3A8A',
    dot3: '#D97706',
    motifs: ['Tenun Ikat Sumba', 'Siluet Komodo', 'Bukit Padar', 'Mbaru Niang'],
  },
  {
    code: '10',
    monthIndex: 9,
    name: 'Okt · Sumut & Aceh',
    region: 'Sumut & Aceh',
    primary: '#4C1D95',
    primaryContainer: '#EDE9FE',
    secondary: '#BE123C',
    tertiary: '#D97706',
    surface: '#F7F4FF',
    onSurface: '#1A1226',
    dot1: '#4C1D95',
    dot2: '#BE123C',
    dot3: '#D97706',
    motifs: ['Rumah Bolon', 'Motif Ulos', 'Danau Toba', 'Tari Saman'],
  },
  {
    code: '11',
    monthIndex: 10,
    name: 'Nov · Maluku',
    region: 'Maluku',
    primary: '#0E7490',
    primaryContainer: '#CFFAFE',
    secondary: '#9A3412',
    tertiary: '#15803D',
    surface: '#F2FAFC',
    onSurface: '#0E1F24',
    dot1: '#0E7490',
    dot2: '#9A3412',
    dot3: '#15803D',
    motifs: ['Cengkih & Pala', 'Pantai Ora', 'Perahu Kora-kora', 'Tifa'],
  },
  {
    code: '12',
    monthIndex: 11,
    name: 'Des · Papua',
    region: 'Papua',
    primary: '#065F46',
    primaryContainer: '#D1FAE5',
    secondary: '#D97706',
    tertiary: '#BE123C',
    surface: '#F2FAF6',
    onSurface: '#0E1F18',
    dot1: '#065F46',
    dot2: '#D97706',
    dot3: '#BE123C',
    motifs: ['Cenderawasih', 'Rumah Honai', 'Tifa Papua', 'Jayawijaya'],
  },
  {
    code: '13',
    monthIndex: null,
    name: 'Extra · Burgundy',
    region: 'Editorial Minimal',
    primary: '#800020',
    primaryContainer: '#FCE4EC',
    secondary: '#B45309',
    tertiary: '#D97706',
    surface: '#FDF2F5',
    onSurface: '#1F0A10',
    dot1: '#800020',
    dot2: '#B45309',
    dot3: '#D97706',
    motifs: ['Editorial Arc', 'Serif Rhythm', 'Diamond Grid', 'Horizon Dots'],
  },
];

export const GLOBAL_THEMES: {
  id: GlobalThemeId;
  label: string;
  desc: string;
  previewCode: string;
}[] = [
  { id: 'nusantara', label: 'Nusantara', desc: 'Auto 12 palet bulanan & motif daerah', previewCode: '04' },
  { id: 'material_you', label: 'Material You', desc: 'Teal dinamis bersih & fokus', previewCode: '00' },
  { id: 'harmoni_tropis', label: 'Harmoni Tropis', desc: 'Hijau laut & aksen senja Bali', previewCode: '03' },
  { id: 'monokrom_zen', label: 'Monokrom Zen', desc: 'Nuansa batu tenang kontras tinggi', previewCode: '00' },
  { id: 'pastel_ringan', label: 'Pastel Ringan', desc: 'Warna lembut menenangkan mata', previewCode: '07' },
  { id: 'burgundy', label: 'Burgundy', desc: 'Aksen editorial merah anggur', previewCode: '13' },
];

export function getPaletteByCode(code: string): PaletteDefinition {
  return PALETTES.find((p) => p.code === code) ?? PALETTES[0];
}

export function getActivePalette(themeId: GlobalThemeId, monthIndex: number): PaletteDefinition {
  switch (themeId) {
    case 'nusantara': {
      const code = String(monthIndex + 1).padStart(2, '0');
      return getPaletteByCode(code);
    }
    case 'material_you':
      return getPaletteByCode('00');
    case 'harmoni_tropis':
      return getPaletteByCode('03');
    case 'burgundy':
      return getPaletteByCode('13');
    case 'monokrom_zen':
      return {
        code: '00',
        monthIndex: null,
        name: 'Monokrom Zen',
        region: 'Neutral Stone',
        primary: '#334155',
        primaryContainer: '#E2E8F0',
        secondary: '#64748B',
        tertiary: '#94A3B8',
        surface: '#F4F5F7',
        onSurface: '#0F172A',
        dot1: '#334155',
        dot2: '#64748B',
        dot3: '#94A3B8',
        motifs: ['Minimal Lines', 'Stone Circles', 'Quiet Grid', 'Soft Balance'],
      };
    case 'pastel_ringan': {
      const base = getPaletteByCode(String(monthIndex + 1).padStart(2, '0'));
      return {
        ...base,
        surface: mixHex(base.surface, '#FFFFFF', 0.45),
        primaryContainer: mixHex(base.primaryContainer, '#FFFFFF', 0.25),
      };
    }
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(hexA);
  const [br, bg, bb] = hexToRgb(hexB);
  const wA = 1 - weightB;
  return rgbToHex(ar * wA + br * weightB, ag * wA + bg * weightB, ab * wA + bb * weightB);
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function wcagContrast(hexA: string, hexB: string): number {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Lightens a hex color toward white until it reaches minContrast against bg (WCAG AA+). */
function liftForDarkInk(seed: string, bg: string, minContrast = 5.2): string {
  let w = 0.36;
  let candidate = mixHex(seed, '#FFFFFF', w);
  while (w < 0.92 && wcagContrast(candidate, bg) < minContrast) {
    w += 0.06;
    candidate = mixHex(seed, '#FFFFFF', w);
  }
  return candidate;
}

/** Ensures a saturated button fill has >= 4.5:1 contrast with #FFFFFF text. */
function richActionFill(seed: string): string {
  if (wcagContrast(seed, '#FFFFFF') >= 4.6) return seed;
  let w = 0.1;
  let candidate = mixHex(seed, '#000000', w);
  while (w < 0.65 && wcagContrast(candidate, '#FFFFFF') < 4.6) {
    w += 0.06;
    candidate = mixHex(seed, '#000000', w);
  }
  return candidate;
}

/**
 * Generates layered Light & Dark mode tokens derived from the active palette.
 * Separates action fill (--t-primary) from accessible text/icon ink (--t-primary-ink).
 */
export function buildCssVariables(palette: PaletteDefinition, isDark: boolean): Record<string, string> {
  if (!isDark) {
    const phoneBg = mixHex(palette.surface, palette.primary, 0.05);
    const primaryAction = richActionFill(palette.primary);
    const primarySoft = hexToRgba(palette.primary, 0.12);
    const islamBg = mixHex(palette.surface, palette.primary, 0.09);
    const islamItemBg = mixHex('#FFFFFF', palette.primary, 0.04);
    const islamInk = palette.primary;
    const islamSub = mixHex(palette.onSurface, palette.primary, 0.25);

    return {
      '--t-primary': primaryAction,
      '--t-primary-ink': palette.primary,
      '--t-primary-soft': primarySoft,
      '--t-primary-container': palette.primaryContainer,
      '--t-on-primary': '#FFFFFF',
      '--t-on-primary-container': palette.onSurface,
      '--t-secondary': palette.secondary,
      '--t-tertiary': palette.tertiary,
      '--t-surface': phoneBg,
      '--t-phone-bg': phoneBg,
      '--t-surface-elevated': '#FFFFFF',
      '--t-surface-tonal': mixHex(palette.surface, palette.primary, 0.08),
      '--t-surface-muted': mixHex(palette.surface, palette.primary, 0.15),
      '--t-on-surface': palette.onSurface,
      '--t-on-surface-muted': mixHex(palette.onSurface, palette.surface, 0.42),
      // Card theme tokens synced with active palette
      '--t-card-accent': primaryAction,
      '--t-card-accent-ink': '#FFFFFF',
      '--t-card-bg': phoneBg,
      '--t-card-surface': '#FFFFFF',
      '--t-card-ink': palette.onSurface,
      '--t-card-muted': mixHex(palette.onSurface, palette.surface, 0.44),
      '--t-card-soft': mixHex(palette.surface, palette.primary, 0.10),
      '--t-card-shadow': `0 2px 6px ${hexToRgba(palette.primary, 0.07)}, 0 14px 32px -12px ${hexToRgba(palette.primary, 0.18)}`,
      // Semantic holiday vs theme-derived Islamic note colors (distinct!)
      '--t-holiday-bg': '#FFF1F2',
      '--t-holiday-ink': '#B91C1C',
      '--t-holiday-chip': '#FEE2E2',
      '--t-cuti-ink': '#9A3412',
      '--t-cuti-chip': '#FFEDD5',
      '--t-fasting-ink': '#0F766E',
      '--t-fasting-chip': '#CCFBF1',
      '--t-islam-bg': islamBg,
      '--t-islam-item-bg': islamItemBg,
      '--t-islam-ink': islamInk,
      '--t-islam-sub': islamSub,
      '--t-divider': hexToRgba(palette.onSurface, 0.08),
      '--t-shadow-tint': hexToRgba(palette.primary, 0.18),
      '--t-glass-bg': hexToRgba(phoneBg, 0.90),
      // 3-stop header/footer fade tokens (100% solid at edge)
      '--t-fade-bg-100': phoneBg,
      '--t-fade-bg-65': hexToRgba(phoneBg, 0.65),
      '--t-fade-bg-0': hexToRgba(phoneBg, 0),
    };
  }

  // Layered dark surfaces (no border, crisp separation between canvas, card, input/toggle-off)
  const darkBase = '#0E1117';
  const darkElevated = '#181D27';
  const darkTonal = '#232A38';
  const darkMuted = '#313B4E';

  // Action fill stays deep & rich so #FFFFFF text is crisp (WCAG AA >= 4.5:1).
  // Text/icon ink is lifted high so labels & icons read cleanly on #181D27 / #232A38.
  const darkActionFill = richActionFill(mixHex(palette.primary, '#FFFFFF', 0.12));
  const darkPrimaryInk = liftForDarkInk(palette.primary, darkElevated, 5.4);
  const darkPrimarySoft = hexToRgba(darkPrimaryInk, 0.18);
  const darkContainer = mixHex(palette.primary, '#181D27', 0.64);
  const islamBgDark = mixHex('#181D27', palette.primary, 0.22);
  const islamItemBgDark = mixHex('#232A38', palette.primary, 0.16);

  return {
    '--t-primary': darkActionFill,
    '--t-primary-ink': darkPrimaryInk,
    '--t-primary-soft': darkPrimarySoft,
    '--t-primary-container': darkContainer,
    '--t-on-primary': '#FFFFFF',
    '--t-on-primary-container': '#F1F5F9',
    '--t-secondary': liftForDarkInk(palette.secondary, darkElevated, 4.8),
    '--t-tertiary': liftForDarkInk(palette.tertiary, darkElevated, 4.8),
    '--t-surface': darkBase,
    '--t-phone-bg': darkBase,
    '--t-surface-elevated': darkElevated,
    '--t-surface-tonal': darkTonal,
    '--t-surface-muted': darkMuted,
    '--t-on-surface': '#F1F5F9',
    '--t-on-surface-muted': '#AAB5C8',
    // Card theme tokens synced with active palette in Dark Mode
    '--t-card-accent': darkActionFill,
    '--t-card-accent-ink': '#FFFFFF',
    '--t-card-bg': darkBase,
    '--t-card-surface': darkElevated,
    '--t-card-ink': '#F1F5F9',
    '--t-card-muted': '#AAB5C8',
    '--t-card-soft': darkTonal,
    '--t-card-shadow': '0 2px 6px rgba(0, 0, 0, 0.30), 0 14px 32px -12px rgba(0, 0, 0, 0.56)',
    // Semantic holiday (soft rose-red) vs theme-derived Islamic note colors
    '--t-holiday-bg': '#26171C',
    '--t-holiday-ink': '#FCA5A5',
    '--t-holiday-chip': 'rgba(220, 38, 38, 0.22)',
    '--t-cuti-ink': '#FDBA74',
    '--t-cuti-chip': 'rgba(234, 88, 12, 0.24)',
    '--t-fasting-ink': '#5EEAD4',
    '--t-fasting-chip': 'rgba(20, 184, 166, 0.22)',
    '--t-islam-bg': islamBgDark,
    '--t-islam-item-bg': islamItemBgDark,
    '--t-islam-ink': darkPrimaryInk,
    '--t-islam-sub': '#CBD5E1',
    '--t-divider': 'rgba(241, 245, 249, 0.08)',
    '--t-shadow-tint': 'rgba(0, 0, 0, 0.45)',
    '--t-glass-bg': hexToRgba(darkBase, 0.90),
    // 3-stop header/footer fade tokens (100% solid at edge)
    '--t-fade-bg-100': darkBase,
    '--t-fade-bg-65': hexToRgba(darkBase, 0.65),
    '--t-fade-bg-0': hexToRgba(darkBase, 0),
  };
}

