import React from 'react';
import type { PaletteDefinition } from '../data/palettes';

interface LauncherIconSvgProps {
  palette: PaletteDefinition;
  size?: number;
  monochrome?: boolean;
  monochromeColor?: string;
  maskShape?: 'squircle' | 'circle' | 'rounded' | 'none';
  showSafeZone?: boolean;
}

/**
 * Renders the exact Master Launcher Icon Vector (rx=280 squircle) and Android 17 <monochrome> layer.
 */
export const LauncherIconSvg: React.FC<LauncherIconSvgProps> = ({
  palette,
  size = 64,
  monochrome = false,
  monochromeColor = '#1E293B',
  maskShape = 'none',
  showSafeZone = false,
}) => {
  const maskId = `mono-cut-${palette.code}-${size}`;
  const maskClass =
    maskShape === 'circle'
      ? 't-mask-circle'
      : maskShape === 'rounded'
      ? 't-mask-rounded'
      : maskShape === 'squircle'
      ? 't-mask-squircle'
      : '';

  return (
    <div
      className={maskClass}
      style={{
        width: size,
        height: size,
        position: 'relative',
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 1024 1024"
        aria-label={`Tanggalan icon ${palette.name}`}
      >
        {monochrome ? (
          <>
            <defs>
              <mask id={maskId}>
                <rect width="1024" height="1024" fill="#FFFFFF" />
                <rect x="240" y="212" width="544" height="112" rx="56" ry="56" fill="#000000" />
                <g
                  fill="none"
                  stroke="#000000"
                  strokeWidth="64"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M342 478 L420 424 L420 648" />
                  <path d="M520 424 L682 424 L574 648" />
                </g>
                <rect x="336" y="742" width="108" height="64" rx="32" ry="32" fill="#000000" />
                <circle cx="516" cy="774" r="32" fill="#000000" />
                <circle cx="628" cy="774" r="32" fill="#000000" />
              </mask>
            </defs>
            <rect
              x="112"
              y="112"
              width="800"
              height="800"
              rx="280"
              ry="280"
              fill={monochromeColor}
              mask={`url(#${maskId})`}
            />
          </>
        ) : (
          <>
            <rect x="112" y="112" width="800" height="800" rx="280" ry="280" fill={palette.surface} />
            <rect x="240" y="212" width="544" height="112" rx="56" ry="56" fill={palette.primaryContainer} />
            <g
              fill="none"
              stroke={palette.primary}
              strokeWidth="64"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M342 478 L420 424 L420 648" />
              <path d="M520 424 L682 424 L574 648" />
            </g>
            <rect x="336" y="742" width="108" height="64" rx="32" ry="32" fill={palette.dot1} />
            <circle cx="516" cy="774" r="32" fill={palette.dot2} />
            <circle cx="628" cy="774" r="32" fill={palette.dot3} />
          </>
        )}

        {showSafeZone && (
          <circle
            cx="512"
            cy="512"
            r="307"
            fill="none"
            stroke="#EF4444"
            strokeWidth="12"
            strokeDasharray="24 18"
            opacity="0.8"
          />
        )}
      </svg>
    </div>
  );
};
