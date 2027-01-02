/**
 * Bridge helpers connecting the Tanggalan WebView with native Android
 * RemoteViews widgets (TGL-001) and unified dynamic launcher icons (TGL-002).
 * Safely no-ops on web/PWA environments.
 */

export interface NativeWidgetSyncPayload {
  themePrimary: string;
  iconPaletteCode: string;
  surface: string;
  primary: string;
  primaryContainer: string;
  dot1: string;
  dot2: string;
  dot3: string;
  nextHolidayTitle: string;
  nextHolidayDate: string;
  nextEventTitle: string;
  nextEventDate: string;
  hijriText: string;
  wetonText: string;
  isDark: boolean;
}

interface TanggalanBridgePlugin {
  setStatusBarStyle?: (opts: { darkIcons: boolean }) => Promise<void>;
  setWidgetOpacity?: (opts: { opacity: number }) => Promise<{ opacity: number }>;
  syncWidgetData?: (payload: NativeWidgetSyncPayload) => Promise<void>;
  setLauncherIconPalette?: (opts: { code: string }) => Promise<{ mode: string; palette: string; autoMonthly?: boolean; day?: number }>;
  setLauncherIconAutoMonthly?: () => Promise<{ mode: string; palette: string; autoMonthly?: boolean; day?: number }>;
  setLauncherIconDaily?: () => Promise<{ mode: string; palette?: string; autoMonthly?: boolean; day: number }>;
}

function getBridgePlugin(): TanggalanBridgePlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor;
  const plugin = cap?.Plugins?.TanggalanUpdate as TanggalanBridgePlugin | undefined;
  return plugin ?? null;
}

export function nativeSetWidgetOpacity(opacity: number): void {
  const clamped = Math.max(0, Math.min(100, Math.round(opacity)));
  void getBridgePlugin()?.setWidgetOpacity?.({ opacity: clamped }).catch(() => undefined);
}

export function nativeSyncWidgetData(payload: NativeWidgetSyncPayload): void {
  void getBridgePlugin()?.syncWidgetData?.(payload).catch(() => undefined);
}

export function nativeSetLauncherIconPalette(code: string): void {
  const safeCode = code.padStart(2, '0');
  void getBridgePlugin()?.setLauncherIconPalette?.({ code: safeCode }).catch(() => undefined);
}

export function nativeSetLauncherIconAutoMonthly(): void {
  const plugin = getBridgePlugin();
  if (plugin?.setLauncherIconAutoMonthly) {
    void plugin.setLauncherIconAutoMonthly().catch(() => undefined);
    return;
  }
  void plugin?.setLauncherIconDaily?.().catch(() => undefined);
}

export function nativeSetLauncherIconDaily(): void {
  nativeSetLauncherIconAutoMonthly();
}

export function nativeSetStatusBarStyle(darkIcons: boolean): void {
  void getBridgePlugin()?.setStatusBarStyle?.({ darkIcons }).catch(() => undefined);
}
