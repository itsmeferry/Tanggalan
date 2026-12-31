import type { PaletteDefinition } from '../data/palettes';

/**
 * Generates the exact verbatim Master Launcher Icon SVG (rx=280 squircle)
 * using the 14 Tanggalan color palettes.
 */
export function buildLauncherIconSvgString(palette: PaletteDefinition): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect x="112" y="112" width="800" height="800" rx="280" ry="280" fill="${palette.surface}"/>
  <rect x="240" y="212" width="544" height="112" rx="56" ry="56" fill="${palette.primaryContainer}"/>
  <g fill="none" stroke="${palette.primary}" stroke-width="64" stroke-linecap="round" stroke-linejoin="round">
    <path d="M342 478 L420 424 L420 648"/>
    <path d="M520 424 L682 424 L574 648"/>
  </g>
  <rect x="336" y="742" width="108" height="64" rx="32" ry="32" fill="${palette.dot1}"/>
  <circle cx="516" cy="774" r="32" fill="${palette.dot2}"/>
  <circle cx="628" cy="774" r="32" fill="${palette.dot3}"/>
</svg>`;
}

/**
 * Exact Android 17 <monochrome> themed icon layer cutout mask SVG.
 */
export function buildMonochromeIconSvgString(fgColor = '#FFFFFF'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <mask id="cutouts">
      <rect width="1024" height="1024" fill="#FFFFFF"/>
      <rect x="240" y="212" width="544" height="112" rx="56" ry="56" fill="#000000"/>
      <g fill="none" stroke="#000000" stroke-width="64" stroke-linecap="round" stroke-linejoin="round">
        <path d="M342 478 L420 424 L420 648"/>
        <path d="M520 424 L682 424 L574 648"/>
      </g>
      <rect x="336" y="742" width="108" height="64" rx="32" ry="32" fill="#000000"/>
      <circle cx="516" cy="774" r="32" fill="#000000"/>
      <circle cx="628" cy="774" r="32" fill="#000000"/>
    </mask>
  </defs>
  <rect x="112" y="112" width="800" height="800" rx="280" ry="280" fill="${fgColor}" mask="url(#cutouts)"/>
</svg>`;
}

/**
 * Dynamically syncs the browser tab favicon and theme-color meta tag
 * to match the active Tanggalan palette.
 */
export function syncDynamicFavicon(palette: PaletteDefinition): void {
  if (typeof document === 'undefined') return;
  const svg = buildLauncherIconSvgString(palette);
  const encoded = 'data:image/svg+xml,' + encodeURIComponent(svg);
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    document.head.appendChild(link);
  }
  link.href = encoded;

  let metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metaTheme) {
    metaTheme = document.createElement('meta');
    metaTheme.name = 'theme-color';
    document.head.appendChild(metaTheme);
  }
  metaTheme.content = palette.primary;
}

export function downloadSvgFile(filename: string, svgString: string): void {
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
