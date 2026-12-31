import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { UI_TEXT, type LangCode } from '../data/i18n';
import {
  GLOBAL_THEMES,
  PALETTES,
  getPaletteByCode,
  type GlobalThemeId,
  type PaletteDefinition,
} from '../data/palettes';
import {
  buildLauncherIconSvgString,
  buildMonochromeIconSvgString,
  downloadSvgFile,
} from '../lib/icons';
import { triggerHaptic } from '../lib/haptics';
import { LauncherIconSvg } from './LauncherIconSvg';

interface ThemesAndIconsViewProps {
  lang: LangCode;
  globalTheme: GlobalThemeId;
  activePalette: PaletteDefinition;
  selectedIconCode: string | null; // null = follow active theme/month
  widgetOpacity: number; // 0..100
  hapticsEnabled: boolean;
  onSelectTheme: (id: GlobalThemeId) => void;
  onSelectIconCode: (code: string | null) => void;
  onChangeWidgetOpacity: (opacity: number) => void;
  onToast: (msg: string) => void;
}

export const ThemesAndIconsView: React.FC<ThemesAndIconsViewProps> = ({
  lang,
  globalTheme,
  activePalette,
  selectedIconCode,
  widgetOpacity,
  hapticsEnabled,
  onSelectTheme,
  onSelectIconCode,
  onChangeWidgetOpacity,
  onToast,
}) => {
  const t = UI_TEXT[lang];
  const [maskShape, setMaskShape] = useState<'squircle' | 'circle' | 'rounded'>('squircle');
  const [monochromeMode, setMonochromeMode] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);

  const previewPalette = selectedIconCode ? getPaletteByCode(selectedIconCode) : activePalette;

  const handleDownloadColor = () => {
    triggerHaptic('confirm', hapticsEnabled);
    downloadSvgFile(
      `tanggalan-icon-${previewPalette.code}.svg`,
      buildLauncherIconSvgString(previewPalette)
    );
    onToast(t.copiedToast);
  };

  const handleDownloadMono = () => {
    triggerHaptic('confirm', hapticsEnabled);
    downloadSvgFile(
      `tanggalan-icon-monochrome.svg`,
      buildMonochromeIconSvgString('#FFFFFF')
    );
    onToast(t.copiedToast);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Global Theme Engine (6 modes) */}
      <section className="t-card flex flex-col gap-4">
        <div>
          <h2 className="font-display font-bold text-lg">Tema Global</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
            Mengubah palet warna, motif Nusantara, dan sinkronisasi ikon aplikasi secara otomatis.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {GLOBAL_THEMES.map((gt) => {
            const p = getPaletteByCode(gt.previewCode);
            const active = globalTheme === gt.id;
            return (
              <button
                key={gt.id}
                type="button"
                className="t-card-tonal text-left border-0 cursor-pointer flex items-center gap-3.5 transition-transform active:scale-[0.98]"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--t-primary-container)',
                        color: 'var(--t-on-primary-container)',
                      }
                    : undefined
                }
                onClick={() => {
                  triggerHaptic('confirm', hapticsEnabled);
                  onSelectTheme(gt.id);
                }}
              >
                <LauncherIconSvg palette={p} size={46} maskShape="squircle" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm">{gt.label}</div>
                  <div className="text-xs mt-0.5 opacity-80 leading-snug">{gt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Master Adaptive Launcher Icon Studio */}
      <section className="t-card flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg">{t.launcherIcons}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
              Vektor master rx=280 squircle + lapisan monochrome Android 17 dalam zona aman 60%.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['squircle', 'circle', 'rounded'] as const).map((shape) => (
              <button
                key={shape}
                type="button"
                className={`t-option-pill ${maskShape === shape ? 'is-active' : ''}`}
                style={{ minHeight: 36, padding: '5px 12px', fontSize: '0.78rem' }}
                onClick={() => setMaskShape(shape)}
              >
                {shape === 'squircle' ? 'Squircle' : shape === 'circle' ? 'Lingkaran' : 'Bulat'}
              </button>
            ))}
          </div>
        </div>

        {/* Live Large Preview Stage */}
        <div className="t-card-tonal flex flex-col sm:flex-row items-center justify-between gap-6 p-6">
          <div className="flex items-center gap-6">
            <div
              className="flex items-center justify-center rounded-3xl p-4"
              style={{
                backgroundColor: monochromeMode ? 'var(--t-primary)' : 'var(--t-surface-elevated)',
              }}
            >
              <LauncherIconSvg
                palette={previewPalette}
                size={112}
                monochrome={monochromeMode}
                monochromeColor="#FFFFFF"
                maskShape={maskShape}
                showSafeZone={showSafeZone}
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--t-primary)' }}>
                Kode {previewPalette.code} · {previewPalette.region}
              </div>
              <div className="font-display font-bold text-xl">{previewPalette.name}</div>
              <div className="flex items-center gap-2 mt-2">
                {[
                  previewPalette.primary,
                  previewPalette.primaryContainer,
                  previewPalette.secondary,
                  previewPalette.tertiary,
                ].map((hex) => (
                  <span
                    key={hex}
                    className="inline-block w-6 h-6 rounded-full"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 justify-center sm:justify-end">
            <button
              type="button"
              className={`t-option-pill ${monochromeMode ? 'is-active' : ''}`}
              onClick={() => setMonochromeMode(!monochromeMode)}
            >
              {t.monochromePreview}
            </button>
            <button
              type="button"
              className={`t-option-pill ${showSafeZone ? 'is-active-tonal' : ''}`}
              onClick={() => setShowSafeZone(!showSafeZone)}
            >
              {t.safeZone}
            </button>
            <button
              type="button"
              className="t-btn-primary"
              onClick={monochromeMode ? handleDownloadMono : handleDownloadColor}
            >
              <Download size={16} />
              {t.downloadSvg}
            </button>
          </div>
        </div>

        {/* All 14 Palette Icons Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
          {PALETTES.map((p) => {
            const isSelected = (selectedIconCode ?? activePalette.code) === p.code;
            return (
              <button
                key={p.code}
                type="button"
                className="t-card-tonal border-0 cursor-pointer flex flex-col items-center gap-2 p-3 transition-transform active:scale-95"
                style={
                  isSelected
                    ? {
                        backgroundColor: 'var(--t-primary-container)',
                        color: 'var(--t-on-primary-container)',
                      }
                    : undefined
                }
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onSelectIconCode(p.code);
                }}
              >
                <LauncherIconSvg
                  palette={p}
                  size={56}
                  monochrome={monochromeMode}
                  monochromeColor={isSelected ? 'var(--t-primary)' : 'var(--t-on-surface)'}
                  maskShape={maskShape}
                  showSafeZone={showSafeZone}
                />
                <div className="text-center">
                  <div className="text-xs font-bold tabular-nums">{p.code}</div>
                  <div className="text-[11px] opacity-80 truncate max-w-[92px]">
                    {p.region.split('/')[0].trim()}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex justify-between items-center pt-1">
          <p className="text-xs" style={{ color: 'var(--t-on-surface-muted)' }}>
            Ikon tab browser ikut berganti otomatis mengikuti palet aktif.
          </p>
          {selectedIconCode && (
            <button
              type="button"
              className="t-option-pill"
              style={{ minHeight: 36, padding: '4px 12px', fontSize: '0.78rem' }}
              onClick={() => onSelectIconCode(null)}
            >
              Ikuti tema otomatis
            </button>
          )}
        </div>
      </section>

      {/* Month Widget Transparency Option (synced to native Glance WidgetPrefs) */}
      <section className="t-card flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg">{t.widgetTransparency}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--t-on-surface-muted)' }}>
              {t.widgetTransparencyDesc}
            </p>
          </div>
          <span className="font-display font-bold text-sm tabular-nums" style={{ color: 'var(--t-primary)' }}>
            {widgetOpacity}%
          </span>
        </div>

        <div
          className="rounded-3xl p-5 flex items-center justify-center"
          style={{
            background: `linear-gradient(135deg, ${activePalette.primaryContainer}, ${activePalette.tertiary}55, ${activePalette.primary}40)`,
          }}
        >
          <div
            className="w-full max-w-[320px] rounded-2xl p-4"
            style={{
              backgroundColor: `rgba(255, 255, 255, ${(widgetOpacity / 100).toFixed(2)})`,
              color: '#0E1F24',
              boxShadow: '0 8px 24px -14px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-extrabold text-xs" style={{ color: activePalette.primary }}>
                JANUARI 2027
              </span>
              <span className="text-[11px] font-semibold opacity-70">Widget Bulan</span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold opacity-75 mb-1">
              <span>M</span><span>S</span><span>S</span><span>R</span><span>K</span><span>J</span><span>S</span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
              {[27, 28, 29, 30, 31, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => (
                <span
                  key={`${n}-${i}`}
                  className="py-0.5 rounded-md"
                  style={
                    n === 5
                      ? { backgroundColor: activePalette.primary, color: '#FFFFFF', fontWeight: 700 }
                      : i < 5
                      ? { opacity: 0.35 }
                      : undefined
                  }
                >
                  {n}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label={t.widgetTransparency}
            value={widgetOpacity}
            onChange={(e) => onChangeWidgetOpacity(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--t-primary)' }}
          />
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Transparan (30%)', val: 30 },
              { label: 'Semi (70%)', val: 70 },
              { label: 'Solid (95%)', val: 95 },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                className={`t-option-pill ${widgetOpacity === preset.val ? 'is-active-tonal' : ''}`}
                style={{ minHeight: 36, padding: '5px 14px', fontSize: '0.78rem' }}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onChangeWidgetOpacity(preset.val);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
