package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Bundle;
import android.util.LruCache;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * Approved Sesi #19 final widget visual specification (Java mirror of TanggalanWidgetSpec.kt
 * for Capacitor APK builds · v0.2.5-beta, VC 28):
 * - 4 native widgets: 1x1 Daily (1.00:1), 3x1 National Holiday (2.87:1),
 *   4x2 Split 70:30 (2.12:1), and 4x3 Full Monthly Calendar (1.25:1)
 * - 100% SOLID backgrounds (alpha = 255, NO transparency, NO borders) across all 14 palettes
 * - Uniform square-circle cells (13dp full / 10dp compact — NO mixed circles)
 * - Continuous elapsed-days timeline band (day 1 -> today)
 * - High-contrast Dark Mode typography (#FFFFFF / #CBD5E1 / luminous primaryInkDark)
 * - LruCache bitmap store, MAX_BITMAP_WIDTH_PX = 720, UPDATE_DEBOUNCE_MS = 250L.
 */
public final class TanggalanWidgetSpec {

    public static final int WIDGET_COUNT = 4;
    public static final boolean IS_SOLID_BACKGROUND = true;
    public static final int SURFACE_ALPHA = 255;

    // Locked home screen aspect ratios (Sesi #19)
    public static final float RATIO_1X1 = 1.00f;
    public static final float RATIO_3X1 = 2.87f;
    public static final float RATIO_SPLIT_4X2 = 2.12f;
    public static final float RATIO_MONTHLY_4X3 = 1.25f;

    // Split 70:30 column weights
    public static final float SPLIT_CALENDAR_WEIGHT = 7f;
    public static final float SPLIT_PILLS_WEIGHT = 3f;

    public enum CalendarSizeBucket {
        COMPACT_3X2,
        FULL_4X3,
        WIDE_4X4
    }

    public static final class PaletteColors {
        public final String code;
        public final int primary;
        public final int primaryInkLight;
        public final int primaryInkDark;
        public final int primaryContainer;
        public final int onPrimaryContainer;
        public final int bgLight;
        public final int bgDark;
        public final int cellTintLight;
        public final int cellTintDark;
        public final int timelineBandLight;
        public final int timelineBandDark;
        public final int timelineCapLight;
        public final int timelineCapDark;
        public final int badgeBgLight;
        public final int badgeBgDark;
        public final int footBgLight;
        public final int footBgDark;
        public final int dot1;
        public final int dot2;
        public final int dot3;

        public PaletteColors(
            String code,
            int primary,
            int primaryInkLight,
            int primaryInkDark,
            int primaryContainer,
            int onPrimaryContainer,
            int bgLight,
            int bgDark,
            int cellTintLight,
            int cellTintDark,
            int timelineBandLight,
            int timelineBandDark,
            int timelineCapLight,
            int timelineCapDark,
            int dot1,
            int dot2,
            int dot3
        ) {
            this(
                code, primary, primaryInkLight, primaryInkDark,
                primaryContainer, onPrimaryContainer, bgLight, bgDark,
                cellTintLight, cellTintDark, timelineBandLight, timelineBandDark,
                timelineCapLight, timelineCapDark,
                primaryContainer,
                blendOpaque(primaryInkDark, bgDark, 0.20f),
                blendOpaque(primary, bgLight, 0.11f),
                blendOpaque(primaryInkDark, bgDark, 0.14f),
                dot1, dot2, dot3
            );
        }

        public PaletteColors(
            String code,
            int primary,
            int primaryInkLight,
            int primaryInkDark,
            int primaryContainer,
            int onPrimaryContainer,
            int bgLight,
            int bgDark,
            int cellTintLight,
            int cellTintDark,
            int timelineBandLight,
            int timelineBandDark,
            int timelineCapLight,
            int timelineCapDark,
            int badgeBgLight,
            int badgeBgDark,
            int footBgLight,
            int footBgDark,
            int dot1,
            int dot2,
            int dot3
        ) {
            this.code = code;
            this.primary = forceOpaque(primary);
            this.primaryInkLight = forceOpaque(primaryInkLight);
            this.primaryInkDark = forceOpaque(primaryInkDark);
            this.primaryContainer = forceOpaque(primaryContainer);
            this.onPrimaryContainer = forceOpaque(onPrimaryContainer);
            this.bgLight = forceOpaque(bgLight);
            this.bgDark = forceOpaque(bgDark);
            this.cellTintLight = forceOpaque(cellTintLight);
            this.cellTintDark = forceOpaque(cellTintDark);
            this.timelineBandLight = forceOpaque(timelineBandLight);
            this.timelineBandDark = forceOpaque(timelineBandDark);
            this.timelineCapLight = forceOpaque(timelineCapLight);
            this.timelineCapDark = forceOpaque(timelineCapDark);
            this.badgeBgLight = forceOpaque(badgeBgLight);
            this.badgeBgDark = forceOpaque(badgeBgDark);
            this.footBgLight = forceOpaque(footBgLight);
            this.footBgDark = forceOpaque(footBgDark);
            this.dot1 = forceOpaque(dot1);
            this.dot2 = forceOpaque(dot2);
            this.dot3 = forceOpaque(dot3);
        }

        public int primaryInk(boolean dark) {
            return dark ? primaryInkDark : primaryInkLight;
        }

        public int bg(boolean dark) {
            return dark ? bgDark : bgLight;
        }

        public int cellTint(boolean dark) {
            return dark ? cellTintDark : cellTintLight;
        }

        public int timelineBand(boolean dark) {
            return dark ? timelineBandDark : timelineBandLight;
        }

        public int timelineCap(boolean dark) {
            return dark ? timelineCapDark : timelineCapLight;
        }

        public int badgeBg(boolean dark) {
            return dark ? badgeBgDark : badgeBgLight;
        }

        public int footBg(boolean dark) {
            return dark ? footBgDark : footBgLight;
        }
    }

    // High-contrast shared text colors (100% opaque)
    public static final int INK_LIGHT = 0xFF111827;
    public static final int MUTED_LIGHT = 0xFF4A5A6D;
    public static final int HOLIDAY_LIGHT = 0xFFD42F2F;
    public static final int CUTI_LIGHT = 0xFF9A6100;

    public static final int INK_DARK = 0xFFFFFFFF;
    public static final int MUTED_DARK = 0xFFCBD5E1;
    public static final int HOLIDAY_DARK = 0xFFFF9494;
    public static final int CUTI_DARK = 0xFFFFE082;

    public static final int HOLIDAY_BADGE = 0xFFD93B3B;
    public static final int CUTI_BADGE = 0xFFE3A008;
    public static final int NOTE_GREEN_DOT = 0xFF17B27B;

    // 100% SOLID soft-tinted surface colors (no alpha transparency)
    public static final int HOLIDAY_SOFT_LIGHT = 0xFFFCE3E3;
    public static final int HOLIDAY_SOFT_DARK = 0xFF44232A;
    public static final int CUTI_SOFT_LIGHT = 0xFFFBF0D3;
    public static final int CUTI_SOFT_DARK = 0xFF3E331A;
    public static final int NOTE_TONAL_LIGHT = 0xFFDCE6F6;
    public static final int NOTE_TONAL_DARK = 0xFF22304A;

    public static final float OUT_OF_MONTH_ALPHA_LIGHT = 0.34f;
    public static final float OUT_OF_MONTH_ALPHA_DARK = 0.48f;

    // Uniform square-circle corner radii (dp) for ALL cells, caps, and timeline outer edges
    public static final float CELL_CORNER_RADIUS_DP_FULL = 13f;
    public static final float CELL_CORNER_RADIUS_DP_COMPACT = 10f;

    public static final int MAX_BITMAP_WIDTH_PX = 720;
    public static final long UPDATE_DEBOUNCE_MS = 250L;

    // Safe memory cap for widget Bitmap LRU cache (4 MB)
    private static final int BITMAP_CACHE_MAX_BYTES = 4 * 1024 * 1024;
    private static final LruCache<String, Bitmap> BITMAP_CACHE =
        new LruCache<String, Bitmap>(BITMAP_CACHE_MAX_BYTES) {
            @Override
            protected int sizeOf(String key, Bitmap bitmap) {
                return bitmap != null ? bitmap.getAllocationByteCount() : 0;
            }
        };

    public static final Map<String, PaletteColors> OFFICIAL_PALETTES;

    static {
        Map<String, PaletteColors> m = new HashMap<>();
        m.put("00", solidPalette("00", 0xFF006A6A, 0xFF7AF0F0, 0xFFB8EFEF, 0xFF002020, 0xFFEEF8F8, 0xFF121E22, 0xFF006A6A, 0xFFE05252, 0xFFF2B63C));
        // Exact approved Jan Jatim ("01") solid values from TanggalanWidgetSpec.kt
        m.put("01", new PaletteColors(
            "01",
            0xFF1E40AF, 0xFF1E40AF, 0xFFA8C5FF, 0xFFDBE6FF, 0xFF0B1D51,
            0xFFF0F4FB, 0xFF141C2B,
            0xFFE2E9F6, 0xFF212C42,
            0xFFCDDBF4, 0xFF253A63,
            0xFFB6CBF0, 0xFF334F82,
            0xFFDBE6FF, 0xFF2A364E,
            0xFFDCE6F6, 0xFF22304A,
            0xFF1E40AF, 0xFFF2B63C, 0xFFE05252
        ));
        m.put("02", solidPalette("02", 0xFF9F1239, 0xFFFFB4C6, 0xFFFFE4E6, 0xFF4C0519, 0xFFFDF0F3, 0xFF281219, 0xFF9F1239, 0xFFF2B63C, 0xFF0E84B8));
        m.put("03", solidPalette("03", 0xFF0F766E, 0xFF7BF2E2, 0xFFCCFBF1, 0xFF042F2E, 0xFFEEFAF8, 0xFF0F2221, 0xFF0F766E, 0xFFF2B63C, 0xFFE05252));
        m.put("04", solidPalette("04", 0xFF78350F, 0xFFFDE08D, 0xFFFEF3C7, 0xFF451A03, 0xFFFBF5EC, 0xFF241910, 0xFF78350F, 0xFFE05252, 0xFF0E84B8));
        m.put("05", solidPalette("05", 0xFF166534, 0xFF86F5B5, 0xFFD1F7DE, 0xFF06331A, 0xFFEEF8F1, 0xFF102017, 0xFF166534, 0xFFF2B63C, 0xFF0E84B8));
        m.put("06", solidPalette("06", 0xFFC2410C, 0xFFFFCC99, 0xFFFFEDD5, 0xFF431407, 0xFFFEF4EC, 0xFF281810, 0xFFC2410C, 0xFF0E84B8, 0xFFF2B63C));
        m.put("07", solidPalette("07", 0xFF1D4ED8, 0xFFA8CCFF, 0xFFDBEAFE, 0xFF172554, 0xFFEDF3FE, 0xFF10192D, 0xFF1D4ED8, 0xFFF2B63C, 0xFFE05252));
        m.put("08", solidPalette("08", 0xFFB91C1C, 0xFFFFA4A4, 0xFFFEE2E2, 0xFF450A0A, 0xFFFDF0F0, 0xFF281316, 0xFFB91C1C, 0xFFF2B63C, 0xFF1E40AF));
        m.put("09", solidPalette("09", 0xFF92400E, 0xFFFDE08D, 0xFFFEF3C7, 0xFF451A03, 0xFFFCF4EA, 0xFF261A10, 0xFF92400E, 0xFFE05252, 0xFF166534));
        m.put("10", solidPalette("10", 0xFF4C1D95, 0xFFDDD0FF, 0xFFEDE9FE, 0xFF2E1065, 0xFFF3EFFD, 0xFF1B142C, 0xFF4C1D95, 0xFFD93B77, 0xFFF2B63C));
        m.put("11", solidPalette("11", 0xFF0E7490, 0xFF8EEFFF, 0xFFCFFAFE, 0xFF083344, 0xFFECF8FA, 0xFF0F2127, 0xFF0E7490, 0xFFF2B63C, 0xFFE05252));
        m.put("12", solidPalette("12", 0xFF065F46, 0xFF86F5C4, 0xFFD1FAE5, 0xFF022C22, 0xFFECF7F2, 0xFF0E2019, 0xFF065F46, 0xFFF2B63C, 0xFF0E84B8));
        m.put("13", solidPalette("13", 0xFF800020, 0xFFFFB3C4, 0xFFF9DCE3, 0xFF3B0010, 0xFFFBEEF2, 0xFF261018, 0xFF800020, 0xFFD93B77, 0xFFF2B63C));
        OFFICIAL_PALETTES = Collections.unmodifiableMap(m);
    }

    private static PaletteColors solidPalette(
        String code,
        int primary,
        int primaryInkDark,
        int primaryContainer,
        int onPrimaryContainer,
        int bgLight,
        int bgDark,
        int dot1,
        int dot2,
        int dot3
    ) {
        return new PaletteColors(
            code,
            primary,
            primary,
            primaryInkDark,
            primaryContainer,
            onPrimaryContainer,
            bgLight,
            bgDark,
            blendOpaque(primary, bgLight, 0.07f),
            blendOpaque(Color.WHITE, bgDark, 0.08f),
            blendOpaque(primary, bgLight, 0.16f),
            blendOpaque(primaryInkDark, bgDark, 0.24f),
            blendOpaque(primary, bgLight, 0.26f),
            blendOpaque(primaryInkDark, bgDark, 0.36f),
            primaryContainer,
            blendOpaque(primaryInkDark, bgDark, 0.20f),
            blendOpaque(primary, bgLight, 0.11f),
            blendOpaque(primaryInkDark, bgDark, 0.15f),
            dot1,
            dot2,
            dot3
        );
    }

    private TanggalanWidgetSpec() {}

    public static PaletteColors paletteForCode(String rawCode) {
        if (rawCode != null) {
            String trimmed = rawCode.trim();
            if (trimmed.length() == 1) trimmed = "0" + trimmed;
            PaletteColors found = OFFICIAL_PALETTES.get(trimmed);
            if (found != null) return found;
        }
        return OFFICIAL_PALETTES.get("00");
    }

    public static CalendarSizeBucket resolveSizeBucket(Bundle options) {
        if (options == null) return CalendarSizeBucket.FULL_4X3;
        int minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
        int minH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 220);
        if (minW < 245 || minH < 175) {
            return CalendarSizeBucket.COMPACT_3X2;
        }
        if (minW >= 320 && minH >= 285) {
            return CalendarSizeBucket.WIDE_4X4;
        }
        return CalendarSizeBucket.FULL_4X3;
    }

    public static String buildCacheKey(
        int year,
        int month,
        int todayDay,
        String paletteCode,
        boolean isDark,
        CalendarSizeBucket bucket,
        int alphaPercent,
        int textScalePercent,
        int dataHash
    ) {
        return year + "-" + month + "-" + todayDay + "-" + paletteCode + "-"
            + isDark + "-" + bucket.name() + "-" + alphaPercent + "-"
            + textScalePercent + "-" + dataHash;
    }

    public static Bitmap getCachedBitmap(String key) {
        if (key == null) return null;
        synchronized (BITMAP_CACHE) {
            Bitmap bmp = BITMAP_CACHE.get(key);
            if (bmp != null && !bmp.isRecycled()) {
                return bmp;
            }
            return null;
        }
    }

    public static void putCachedBitmap(String key, Bitmap bitmap) {
        if (key == null || bitmap == null || bitmap.isRecycled()) return;
        synchronized (BITMAP_CACHE) {
            BITMAP_CACHE.put(key, bitmap);
        }
    }

    public static void clearCache() {
        synchronized (BITMAP_CACHE) {
            BITMAP_CACHE.evictAll();
        }
    }

    /** Forces full opacity (alpha = 255) for 100% solid widget surfaces. */
    public static int forceOpaque(int color) {
        return 0xFF000000 | (color & 0x00FFFFFF);
    }

    /**
     * Blends fg over opaque bg using factor alpha (0..1) and returns a 100% SOLID (0xFF......) color.
     */
    public static int blendOpaque(int fg, int bg, float alpha) {
        float a = Math.max(0f, Math.min(1f, alpha));
        float inv = 1f - a;
        int r = Math.round(Color.red(fg) * a + Color.red(bg) * inv);
        int g = Math.round(Color.green(fg) * a + Color.green(bg) * inv);
        int b = Math.round(Color.blue(fg) * a + Color.blue(bg) * inv);
        return Color.argb(255, r, g, b);
    }

    public static int withAlpha(int color, int alpha0to255) {
        int a = Math.max(0, Math.min(255, alpha0to255));
        return (a << 24) | (color & 0x00FFFFFF);
    }

    public static int mixTonal(int fg, int alpha0to255) {
        return withAlpha(fg, alpha0to255);
    }
}
