import React from 'react';
import {
  PALETTES,
  getPaletteByCode,
  type GlobalThemeId,
  type PaletteDefinition,
} from '../data/palettes';
import { triggerHaptic } from '../lib/haptics';

interface DynamicSquircleProps {
  palette: PaletteDefinition;
  dayNumber: number;
  size: 'hero' | 'mini';
}

/**
 * Live launcher icon preview displaying top capsule, today's numeral,
 * and the signature bottom motif (▬ ● ●) synced to the given palette.
 */
export const DynamicSquircle: React.FC<DynamicSquircleProps> = ({
  palette,
  dayNumber,
  size,
}) => {
  const isHero = size === 'hero';
  return (
    <span
      className={`t-dyn-icon${isHero ? ' is-hero' : ' is-mini'}`}
      style={{
        backgroundColor: palette.surface,
        boxShadow: isHero
          ? `0 6px 18px -6px ${palette.primary}55, 0 2px 6px rgba(0, 0, 0, 0.12)`
          : '0 2px 6px rgba(0, 0, 0, 0.10)',
      }}
      aria-hidden="true"
    >
      <span
        className="t-dyn-icon-cap"
        style={{ backgroundColor: palette.primaryContainer }}
      />
      <span
        className="t-dyn-icon-num tabular-nums"
        style={{ color: palette.primary }}
      >
        {dayNumber}
      </span>
      <span className="t-dyn-icon-motif">
        <span className="t-dyn-icon-bar" style={{ backgroundColor: palette.dot1 }} />
        <span className="t-dyn-icon-dot" style={{ backgroundColor: palette.dot2 }} />
        <span className="t-dyn-icon-dot" style={{ backgroundColor: palette.dot3 }} />
      </span>
    </span>
  );
};

interface ThemesAndIconsViewProps {
  globalTheme: GlobalThemeId;
  activePalette: PaletteDefinition;
  selectedIconCode: string | null;
  hapticsEnabled: boolean;
  onSelectPalette: (code: string) => void;
  onToggleNusantaraAuto: () => void;
}

/**
 * TGL-042: Unified "TEMA & IKON LAUNCHER" hero card replacing the old
 * separate theme & 14-icon download studio blocks.
 */
export const ThemesAndIconsView: React.FC<ThemesAndIconsViewProps> = ({
  globalTheme,
  activePalette,
  selectedIconCode,
  hapticsEnabled,
  onSelectPalette,
  onToggleNusantaraAuto,
}) => {
  const isAutoMonthly = globalTheme === 'nusantara' && selectedIconCode === null;
  const previewPalette = selectedIconCode
    ? getPaletteByCode(selectedIconCode)
    : activePalette;
  const todayNum = new Date().getDate();

  return (
    <section className="t-set-section" aria-label="Tema dan Ikon Launcher">
      <h2 className="t-set-section-label">Tema &amp; Ikon Launcher</h2>
      <div className="t-set-group t-theme-hero">
        <div className="t-theme-hero-top">
          <DynamicSquircle palette={previewPalette} dayNumber={todayNum} size="hero" />
          <div className="t-theme-hero-meta">
            <div className="t-theme-hero-name">{previewPalette.name}</div>
            <p className="t-theme-hero-sub">
              {previewPalette.region} · Ikon otomatis ikut tema &amp; tanggal hari ini.
            </p>
            <span className="t-sync-badge">
              <span className="t-sync-badge-dot" aria-hidden="true" />
              Sinkron otomatis
            </span>
          </div>
        </div>

        <div className="t-set-row t-theme-auto-row">
          <div className="t-set-row-main">
            <div className="t-set-row-text">
              <span className="t-set-row-title">Mode Nusantara (Auto Bulanan)</span>
              <span className="t-set-row-sub">
                Otomatis berganti palet daerah tiap bulan (01–12)
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isAutoMonthly}
              aria-label="Mode Nusantara Auto Bulanan"
              className={`t-switch${isAutoMonthly ? ' is-on' : ''}`}
              onClick={() => {
                triggerHaptic('confirm', hapticsEnabled);
                onToggleNusantaraAuto();
              }}
            >
              <span className="t-switch-thumb" />
            </button>
          </div>
        </div>

        <div className="t-palette-grid" role="group" aria-label="Pilih palet warna global">
          {PALETTES.map((p) => {
            const isActive = previewPalette.code === p.code;
            return (
              <button
                key={p.code}
                type="button"
                className={`t-palette-tile${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onSelectPalette(p.code);
                }}
              >
                <DynamicSquircle palette={p} dayNumber={todayNum} size="mini" />
                <span className="t-palette-tile-text">
                  <span className="t-palette-tile-name">{p.name}</span>
                  <span className="t-palette-tile-region">{p.region}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
