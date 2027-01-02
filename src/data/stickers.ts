/**
 * Pustaka stiker vektor SVG ringan untuk Tanggalan (TGL-009).
 * 24 stiker tematik bergaya Material Expressive dalam 4 kategori.
 * Murni data path SVG inline (tanpa PNG/animasi berat) agar tetap 60/120fps.
 */

export type StickerCategoryId = 'aktivitas' | 'hidup' | 'perjalanan' | 'spiritual';

export interface StickerCategory {
  id: StickerCategoryId;
  label: string;
}

export interface StickerItem {
  id: string;
  label: string;
  category: StickerCategoryId;
  bg: string;
  fg: string;
  /** Elemen SVG kompak dalam koordinat viewBox 0 0 24 24. */
  paths: Array<
    | { tag: 'path'; d: string; fill?: boolean; stroke?: boolean; opacity?: number }
    | { tag: 'circle'; cx: number; cy: number; r: number; fill?: boolean; stroke?: boolean; opacity?: number }
    | { tag: 'rect'; x: number; y: number; width: number; height: number; rx?: number; fill?: boolean; stroke?: boolean; opacity?: number }
  >;
}

export const STICKER_CATEGORIES: StickerCategory[] = [
  { id: 'aktivitas', label: 'Aktivitas' },
  { id: 'hidup', label: 'Keseharian' },
  { id: 'perjalanan', label: 'Perjalanan' },
  { id: 'spiritual', label: 'Momen' },
];

export const STICKERS: StickerItem[] = [
  // Aktivitas (6)
  {
    id: 'meeting',
    label: 'Rapat',
    category: 'aktivitas',
    bg: '#DBEAFE',
    fg: '#1D4ED8',
    paths: [
      { tag: 'rect', x: 4, y: 7, width: 16, height: 11, rx: 3, fill: true, opacity: 0.25 },
      { tag: 'rect', x: 4, y: 7, width: 16, height: 11, rx: 3, stroke: true },
      { tag: 'path', d: 'M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7', stroke: true },
      { tag: 'path', d: 'M4 12.5h16', stroke: true },
    ],
  },
  {
    id: 'laptop',
    label: 'Kantor',
    category: 'aktivitas',
    bg: '#E0E7FF',
    fg: '#4338CA',
    paths: [
      { tag: 'rect', x: 5, y: 6, width: 14, height: 9.5, rx: 2, fill: true, opacity: 0.25 },
      { tag: 'rect', x: 5, y: 6, width: 14, height: 9.5, rx: 2, stroke: true },
      { tag: 'path', d: 'M3 18h18', stroke: true },
    ],
  },
  {
    id: 'study',
    label: 'Belajar',
    category: 'aktivitas',
    bg: '#EDE9FE',
    fg: '#6D28D9',
    paths: [
      { tag: 'path', d: 'M4 7.5A2.5 2.5 0 0 1 6.5 5H12v14H6.5A2.5 2.5 0 0 0 4 21z', fill: true, opacity: 0.22 },
      { tag: 'path', d: 'M20 7.5A2.5 2.5 0 0 0 17.5 5H12v14h5.5A2.5 2.5 0 0 1 20 21z', stroke: true },
      { tag: 'path', d: 'M4 7.5A2.5 2.5 0 0 1 6.5 5H12v14H6.5A2.5 2.5 0 0 0 4 21z', stroke: true },
    ],
  },
  {
    id: 'sport',
    label: 'Olahraga',
    category: 'aktivitas',
    bg: '#DCFCE7',
    fg: '#15803D',
    paths: [
      { tag: 'rect', x: 3.5, y: 9, width: 3, height: 6, rx: 1, fill: true },
      { tag: 'rect', x: 17.5, y: 9, width: 3, height: 6, rx: 1, fill: true },
      { tag: 'path', d: 'M6.5 12h11', stroke: true },
      { tag: 'rect', x: 7, y: 7.5, width: 2.5, height: 9, rx: 1, stroke: true },
      { tag: 'rect', x: 14.5, y: 7.5, width: 2.5, height: 9, rx: 1, stroke: true },
    ],
  },
  {
    id: 'coffee',
    label: 'Kopi',
    category: 'aktivitas',
    bg: '#FEF3C7',
    fg: '#92400E',
    paths: [
      { tag: 'path', d: 'M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', stroke: true },
      { tag: 'path', d: 'M16 11.5h1.5a2 2 0 0 1 0 4H16', stroke: true },
      { tag: 'path', d: 'M8.5 6.5c0-1 1-1.5 1-2.5M12.5 6.5c0-1 1-1.5 1-2.5', stroke: true },
    ],
  },
  {
    id: 'music',
    label: 'Musik',
    category: 'aktivitas',
    bg: '#FCE7F3',
    fg: '#BE185D',
    paths: [
      { tag: 'path', d: 'M10 17V6l9-2v11', stroke: true },
      { tag: 'circle', cx: 7.5, cy: 17.5, r: 2.5, fill: true },
      { tag: 'circle', cx: 16.5, cy: 15.5, r: 2.5, fill: true },
    ],
  },

  // Keseharian (6)
  {
    id: 'birthday',
    label: 'Ultah',
    category: 'hidup',
    bg: '#FFE4E6',
    fg: '#BE123C',
    paths: [
      { tag: 'rect', x: 5, y: 11, width: 14, height: 8, rx: 2.5, fill: true, opacity: 0.25 },
      { tag: 'rect', x: 5, y: 11, width: 14, height: 8, rx: 2.5, stroke: true },
      { tag: 'path', d: 'M5 14.5c2 1.2 3.5-1.2 5.5 0s3.5-1.2 5.5 0 2-0.5 3-0.5', stroke: true },
      { tag: 'path', d: 'M12 11V8', stroke: true },
      { tag: 'circle', cx: 12, cy: 5.8, r: 1.5, fill: true },
    ],
  },
  {
    id: 'family',
    label: 'Keluarga',
    category: 'hidup',
    bg: '#FCE4EC',
    fg: '#AD1457',
    paths: [
      { tag: 'path', d: 'M12 19.5s-6.5-4-6.5-9A3.8 3.8 0 0 1 12 8.2a3.8 3.8 0 0 1 6.5 2.3c0 5-6.5 9-6.5 9z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M12 19.5s-6.5-4-6.5-9A3.8 3.8 0 0 1 12 8.2a3.8 3.8 0 0 1 6.5 2.3c0 5-6.5 9-6.5 9z', stroke: true },
    ],
  },
  {
    id: 'shopping',
    label: 'Belanja',
    category: 'hidup',
    bg: '#FFEDD5',
    fg: '#C2410C',
    paths: [
      { tag: 'path', d: 'M6 8h12l-1 11H7z', fill: true, opacity: 0.24 },
      { tag: 'path', d: 'M6 8h12l-1 11H7z', stroke: true },
      { tag: 'path', d: 'M9 8V6.5a3 3 0 0 1 6 0V8', stroke: true },
    ],
  },
  {
    id: 'finance',
    label: 'Keuangan',
    category: 'hidup',
    bg: '#D1FAE5',
    fg: '#047857',
    paths: [
      { tag: 'rect', x: 4, y: 7, width: 16, height: 10.5, rx: 2.5, fill: true, opacity: 0.25 },
      { tag: 'rect', x: 4, y: 7, width: 16, height: 10.5, rx: 2.5, stroke: true },
      { tag: 'circle', cx: 12, cy: 12.2, r: 2.2, fill: true },
    ],
  },
  {
    id: 'food',
    label: 'Makan',
    category: 'hidup',
    bg: '#FEF9C3',
    fg: '#A16207',
    paths: [
      { tag: 'path', d: 'M5 12h14a7 7 0 0 1-14 0z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M5 12h14a7 7 0 0 1-14 0z', stroke: true },
      { tag: 'path', d: 'M9 8.5c0-1 .8-1.5.8-2.5M14 8.5c0-1 .8-1.5.8-2.5', stroke: true },
    ],
  },
  {
    id: 'health',
    label: 'Kesehatan',
    category: 'hidup',
    bg: '#CCFBF1',
    fg: '#0F766E',
    paths: [
      { tag: 'rect', x: 4.5, y: 4.5, width: 15, height: 15, rx: 4, fill: true, opacity: 0.25 },
      { tag: 'rect', x: 4.5, y: 4.5, width: 15, height: 15, rx: 4, stroke: true },
      { tag: 'path', d: 'M12 8v8M8 12h8', stroke: true },
    ],
  },

  // Perjalanan (6)
  {
    id: 'flight',
    label: 'Pesawat',
    category: 'perjalanan',
    bg: '#E0F2FE',
    fg: '#0369A1',
    paths: [
      { tag: 'path', d: 'M4 13.5l16-6-4.5 11.5-3.2-4.2L4 13.5z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M4 13.5l16-6-4.5 11.5-3.2-4.2L4 13.5z', stroke: true },
      { tag: 'path', d: 'M12.3 14.8L20 7.5', stroke: true },
    ],
  },
  {
    id: 'car',
    label: 'Perjalanan',
    category: 'perjalanan',
    bg: '#CFFAFE',
    fg: '#0E7490',
    paths: [
      { tag: 'path', d: 'M5 13l1.8-4.5h10.4L19 13v4.5H5z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M5 13l1.8-4.5h10.4L19 13v4.5H5z', stroke: true },
      { tag: 'circle', cx: 8.2, cy: 17.5, r: 1.5, fill: true },
      { tag: 'circle', cx: 15.8, cy: 17.5, r: 1.5, fill: true },
    ],
  },
  {
    id: 'beach',
    label: 'Liburan',
    category: 'perjalanan',
    bg: '#FEF3C7',
    fg: '#D97706',
    paths: [
      { tag: 'path', d: 'M4.5 12a7.5 7.5 0 0 1 15 0z', fill: true, opacity: 0.28 },
      { tag: 'path', d: 'M4.5 12a7.5 7.5 0 0 1 15 0z', stroke: true },
      { tag: 'path', d: 'M12 12v7M4 19h16', stroke: true },
    ],
  },
  {
    id: 'home',
    label: 'Rumah',
    category: 'perjalanan',
    bg: '#F3E8FF',
    fg: '#7E22CE',
    paths: [
      { tag: 'path', d: 'M4.5 11.5L12 5l7.5 6.5V19h-15z', fill: true, opacity: 0.22 },
      { tag: 'path', d: 'M4.5 11.5L12 5l7.5 6.5V19h-15z', stroke: true },
      { tag: 'rect', x: 10, y: 13.5, width: 4, height: 5.5, rx: 1, stroke: true },
    ],
  },
  {
    id: 'medicine',
    label: 'Obat',
    category: 'perjalanan',
    bg: '#FEE2E2',
    fg: '#DC2626',
    paths: [
      { tag: 'path', d: 'M7.5 16.5a3.5 3.5 0 0 1 0-5l4-4a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M7.5 16.5a3.5 3.5 0 0 1 0-5l4-4a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0z', stroke: true },
      { tag: 'path', d: 'M9.5 9.5l5 5', stroke: true },
    ],
  },
  {
    id: 'camera',
    label: 'Foto',
    category: 'perjalanan',
    bg: '#E2E8F0',
    fg: '#334155',
    paths: [
      { tag: 'rect', x: 4, y: 8, width: 16, height: 10.5, rx: 2.5, fill: true, opacity: 0.25 },
      { tag: 'rect', x: 4, y: 8, width: 16, height: 10.5, rx: 2.5, stroke: true },
      { tag: 'path', d: 'M9 8l1.2-2h3.6L15 8', stroke: true },
      { tag: 'circle', cx: 12, cy: 13.2, r: 2.6, stroke: true },
    ],
  },

  // Momen & Spiritual (6)
  {
    id: 'mosque',
    label: 'Ibadah',
    category: 'spiritual',
    bg: '#D1FAE5',
    fg: '#065F46',
    paths: [
      { tag: 'path', d: 'M6 19v-5.5C6 9.5 12 7 12 7s6 2.5 6 6.5V19z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M6 19v-5.5C6 9.5 12 7 12 7s6 2.5 6 6.5V19z', stroke: true },
      { tag: 'path', d: 'M12 7V4.5M10.5 19v-3a1.5 1.5 0 0 1 3 0v3', stroke: true },
    ],
  },
  {
    id: 'moon',
    label: 'Malam',
    category: 'spiritual',
    bg: '#E0E7FF',
    fg: '#3730A3',
    paths: [
      { tag: 'path', d: 'M15.5 14.5A6.5 6.5 0 0 1 9.5 5a6.5 6.5 0 1 0 9.5 8.5 6.2 6.2 0 0 1-3.5 1z', fill: true, opacity: 0.3 },
      { tag: 'path', d: 'M15.5 14.5A6.5 6.5 0 0 1 9.5 5a6.5 6.5 0 1 0 9.5 8.5 6.2 6.2 0 0 1-3.5 1z', stroke: true },
    ],
  },
  {
    id: 'star',
    label: 'Penting',
    category: 'spiritual',
    bg: '#FEF3C7',
    fg: '#B45309',
    paths: [
      { tag: 'path', d: 'M12 4.2l2.3 4.7 5.2.7-3.8 3.6.9 5.2L12 15.9l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z', fill: true, opacity: 0.28 },
      { tag: 'path', d: 'M12 4.2l2.3 4.7 5.2.7-3.8 3.6.9 5.2L12 15.9l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z', stroke: true },
    ],
  },
  {
    id: 'gift',
    label: 'Hadiah',
    category: 'spiritual',
    bg: '#FCE7F3',
    fg: '#9D174D',
    paths: [
      { tag: 'rect', x: 5, y: 10, width: 14, height: 9, rx: 2, fill: true, opacity: 0.24 },
      { tag: 'rect', x: 5, y: 10, width: 14, height: 9, rx: 2, stroke: true },
      { tag: 'path', d: 'M12 10v9M4.5 10h15M12 10c-1.8 0-3.5-1-3.5-2.5S10 5.5 12 7.8C14 5.5 15.5 6 15.5 7.5S13.8 10 12 10z', stroke: true },
    ],
  },
  {
    id: 'leaf',
    label: 'Tradisi',
    category: 'spiritual',
    bg: '#DCFCE7',
    fg: '#166534',
    paths: [
      { tag: 'path', d: 'M6 18C6 10 12 5.5 19 5.5c0 7-4.5 12.5-13 12.5z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M6 18C6 10 12 5.5 19 5.5c0 7-4.5 12.5-13 12.5z', stroke: true },
      { tag: 'path', d: 'M6 18l7.5-7.5', stroke: true },
    ],
  },
  {
    id: 'flag',
    label: 'Target',
    category: 'spiritual',
    bg: '#FEE2E2',
    fg: '#B91C1C',
    paths: [
      { tag: 'path', d: 'M6 5h10.5L14 9l2.5 4H6z', fill: true, opacity: 0.25 },
      { tag: 'path', d: 'M6 5h10.5L14 9l2.5 4H6z', stroke: true },
      { tag: 'path', d: 'M6 5v14.5', stroke: true },
    ],
  },
];

const STICKER_MAP = new Map<string, StickerItem>(STICKERS.map((s) => [s.id, s]));

export function getStickerById(id?: string): StickerItem | undefined {
  if (!id) return undefined;
  return STICKER_MAP.get(id);
}
