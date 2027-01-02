import React, { useState } from 'react';
import {
  getStickerById,
  STICKER_CATEGORIES,
  STICKERS,
  type StickerCategoryId,
} from '../data/stickers';

interface StickerIconProps {
  stickerId?: string;
  size?: number;
  /** True = tampilkan badge tonal bulat di belakang SVG; false = SVG polos kontras. */
  badge?: boolean;
  /** Warna stroke/fill kustom (mis. '#FFFFFF' di atas kartu acara solid). */
  monoColor?: string;
  className?: string;
}

/**
 * Render satu stiker vektor SVG inline ringan (60/120fps, tanpa PNG).
 */
export const StickerIcon: React.FC<StickerIconProps> = ({
  stickerId,
  size = 16,
  badge = true,
  monoColor,
  className,
}) => {
  const item = getStickerById(stickerId);
  if (!item) return null;
  const fg = monoColor ?? item.fg;
  const svgSize = badge ? Math.round(size * 0.78) : size;
  const svg = (
    <svg
      width={svgSize}
      height={svgSize}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={badge ? undefined : className}
      style={{ flexShrink: 0 }}
    >
      {item.paths.map((p, idx) => {
        const fill = p.fill ? fg : 'none';
        const stroke = p.stroke ? fg : 'none';
        const common = {
          key: idx,
          fill,
          stroke,
          strokeWidth: p.stroke ? 2 : undefined,
          strokeLinecap: p.stroke ? ('round' as const) : undefined,
          strokeLinejoin: p.stroke ? ('round' as const) : undefined,
          opacity: p.opacity,
        };
        if (p.tag === 'circle') {
          return <circle {...common} cx={p.cx} cy={p.cy} r={p.r} />;
        }
        if (p.tag === 'rect') {
          return <rect {...common} x={p.x} y={p.y} width={p.width} height={p.height} rx={p.rx} />;
        }
        return <path {...common} d={p.d} />;
      })}
    </svg>
  );

  if (!badge) return svg;

  return (
    <span
      className={`t-sticker-badge${className ? ` ${className}` : ''}`}
      style={{
        width: size,
        height: size,
        backgroundColor: item.bg,
      }}
      aria-hidden="true"
    >
      {svg}
    </span>
  );
};

interface StickerPickerProps {
  selectedId?: string;
  onSelect: (id: string | undefined) => void;
}

/**
 * Pemilih stiker ringkas tanpa border, tanpa checklist, dan tanpa scrollbar terlihat.
 */
export const StickerPicker: React.FC<StickerPickerProps> = ({ selectedId, onSelect }) => {
  const initialCat: StickerCategoryId =
    getStickerById(selectedId)?.category ?? 'aktivitas';
  const [cat, setCat] = useState<StickerCategoryId>(initialCat);
  const items = STICKERS.filter((s) => s.category === cat);

  return (
    <div className="t-sticker-picker" role="group" aria-label="Pilih stiker acara">
      <div className="t-sticker-cats" role="tablist" aria-label="Kategori stiker">
        {STICKER_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={cat === c.id}
            className={`t-sticker-cat${cat === c.id ? ' is-active' : ''}`}
            onClick={() => setCat(c.id)}
          >
            {c.label}
          </button>
        ))}
        {selectedId && (
          <button
            type="button"
            className="t-sticker-cat is-clear"
            onClick={() => onSelect(undefined)}
          >
            Hapus
          </button>
        )}
      </div>

      <div className="t-sticker-grid">
        {items.map((item) => {
          const active = selectedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`t-sticker-item${active ? ' is-active' : ''}`}
              aria-pressed={active}
              aria-label={`Stiker ${item.label}`}
              onClick={() => onSelect(active ? undefined : item.id)}
            >
              <StickerIcon stickerId={item.id} size={28} badge />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
