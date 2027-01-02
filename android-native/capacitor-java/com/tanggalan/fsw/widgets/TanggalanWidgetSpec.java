package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.util.LruCache;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * Approved Sesi #16 final widget visual specification (Java mirror of TanggalanWidgetSpec.kt
 * for Capacitor APK builds):
 * - Uniform square-circle cells (incl. timeline start cap & today cap — NO mixed circles)
 * - Continuous elapsed-days timeline band (day 1 -> today)
 * - High-contrast Dark Mode typography (#FFFFFF / #CBD5E1 / luminous primaryInkDark)
 * - Official 14 palettes (00..13), dynamic size buckets, and LruCache bitmap store.
 */
public final class TanggalanWidgetSpec {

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
            this.code = code;
            this.primary = primary;
            this.primaryInkLight = primaryInkLight;
            this.primaryInkDark = primaryInkDark;
            this.primaryContainer = primaryContainer;
            this.onPrimaryContainer = onPrimaryContainer;
            this.bgLight = bgLight;
            this.bgDark = bgDark;
            this.cellTintLight = cellTintLight;
            this.cellTintDark = cellTintDark;
            this.timelineBandLight = timelineBandLight;
            this.timelineBandDark = timelineBandDark;
            this.timelineCapLight = timelineCapLight;
            this.timelineCapDark = timelineCapDark;
            this.dot1 = dot1;
            this.dot2 = dot2;
            this.dot3 = dot3;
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
    }

    // High-contrast shared text colors (especially Dark Mode)
    public static final int INK_LIGHT = 0xFF111827;
    public static final int MUTED_LIGHT = 0xFF4A5A6D;
    public static final int HOLIDAY_LIGHT = 0xFFD42F2F;
    public static final int CUTI_LIGHT = 0xFF9D6200;

    public static final int INK_DARK = 0xFFFFFFFF;
    public static final int MUTED_DARK = 0xFFCBD5E1;
    public static final int HOLIDAY_DARK = 0xFFFF9494;
    public static final int CUTI_DARK = 0xFFFFE082;

    public static final int HOLIDAY_BADGE = 0xFFD93B3B;
    public static final int CUTI_BADGE = 0xFFE3A008;
    public static final int NOTE_GREEN_DOT = 0xFF17A974;

    public static final int HOLIDAY_SOFT_LIGHT = 0x22D93B3B;
    public static final int HOLIDAY_SOFT_DARK = 0x38FF6B6B;
    public static final int CUTI_SOFT_LIGHT = 0x30F2B63C;
    public static final int CUTI_SOFT_DARK = 0x38F2B63C;
    public static final int NOTE_TONAL_LIGHT = 0x1D006A6A;
    public static final int NOTE_TONAL_DARK = 0x2E7AF0F0;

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
        m.put("00", new PaletteColors("00", 0xFF006A6A, 0xFF006A6A, 0xFF7AF0F0, 0xFFB8EFEF, 0xFF002020, 0xFFEEF8F8, 0xFF121E22, 0x0E006A6A, 0x13FFFFFF, 0x24006A6A, 0x3D7AF0F0, 0x3D006A6A, 0x5C7AF0F0, 0xFF006A6A, 0xFFE05252, 0xFFF2B63C));
        m.put("01", new PaletteColors("01", 0xFF1E40AF, 0xFF1E40AF, 0xFFA8C5FF, 0xFFDBE6FF, 0xFF0B1D51, 0xFFEFF3FD, 0xFF12192C, 0x0E1E40AF, 0x13FFFFFF, 0x241E40AF, 0x40A8C5FF, 0x3D1E40AF, 0x61A8C5FF, 0xFF1E40AF, 0xFFF2B63C, 0xFFE05252));
        m.put("02", new PaletteColors("02", 0xFF9F1239, 0xFF9F1239, 0xFFFFB4C6, 0xFFFFE4E6, 0xFF4C0519, 0xFFFDF0F3, 0xFF281219, 0x0E9F1239, 0x13FFFFFF, 0x249F1239, 0x3DFFB4C6, 0x3D9F1239, 0x5CFFB4C6, 0xFF9F1239, 0xFFF2B63C, 0xFF0E84B8));
        m.put("03", new PaletteColors("03", 0xFF0F766E, 0xFF0F766E, 0xFF7BF2E2, 0xFFCCFBF1, 0xFF042F2E, 0xFFEEFAF8, 0xFF0F2221, 0x0E0F766E, 0x13FFFFFF, 0x240F766E, 0x3D7BF2E2, 0x3D0F766E, 0x5C7BF2E2, 0xFF0F766E, 0xFFF2B63C, 0xFFE05252));
        m.put("04", new PaletteColors("04", 0xFF78350F, 0xFF78350F, 0xFFFDE08D, 0xFFFEF3C7, 0xFF451A03, 0xFFFBF5EC, 0xFF241910, 0x0E78350F, 0x13FFFFFF, 0x2478350F, 0x3DFDE08D, 0x3D78350F, 0x5CFDE08D, 0xFF78350F, 0xFFE05252, 0xFF0E84B8));
        m.put("05", new PaletteColors("05", 0xFF166534, 0xFF166534, 0xFF86F5B5, 0xFFD1F7DE, 0xFF06331A, 0xFFEEF8F1, 0xFF102017, 0x0E166534, 0x13FFFFFF, 0x24166534, 0x3D86F5B5, 0x3D166534, 0x5C86F5B5, 0xFF166534, 0xFFF2B63C, 0xFF0E84B8));
        m.put("06", new PaletteColors("06", 0xFFC2410C, 0xFFC2410C, 0xFFFFCC99, 0xFFFFEDD5, 0xFF431407, 0xFFFEF4EC, 0xFF281810, 0x0EC2410C, 0x13FFFFFF, 0x24C2410C, 0x3DFFCC99, 0x3DC2410C, 0x5CFFCC99, 0xFFC2410C, 0xFF0E84B8, 0xFFF2B63C));
        m.put("07", new PaletteColors("07", 0xFF1D4ED8, 0xFF1D4ED8, 0xFFA8CCFF, 0xFFDBEAFE, 0xFF172554, 0xFFEDF3FE, 0xFF10192D, 0x0E1D4ED8, 0x13FFFFFF, 0x241D4ED8, 0x40A8CCFF, 0x3D1D4ED8, 0x61A8CCFF, 0xFF1D4ED8, 0xFFF2B63C, 0xFFE05252));
        m.put("08", new PaletteColors("08", 0xFFB91C1C, 0xFFB91C1C, 0xFFFFA4A4, 0xFFFEE2E2, 0xFF450A0A, 0xFFFDF0F0, 0xFF281316, 0x0EB91C1C, 0x13FFFFFF, 0x24B91C1C, 0x3DFFA4A4, 0x3DB91C1C, 0x5CFFA4A4, 0xFFB91C1C, 0xFFF2B63C, 0xFF1E40AF));
        m.put("09", new PaletteColors("09", 0xFF92400E, 0xFF92400E, 0xFFFDE08D, 0xFFFEF3C7, 0xFF451A03, 0xFFFCF4EA, 0xFF261A10, 0x0E92400E, 0x13FFFFFF, 0x2492400E, 0x3DFDE08D, 0x3D92400E, 0x5CFDE08D, 0xFF92400E, 0xFFE05252, 0xFF166534));
        m.put("10", new PaletteColors("10", 0xFF4C1D95, 0xFF4C1D95, 0xFFDDD0FF, 0xFFEDE9FE, 0xFF2E1065, 0xFFF3EFFD, 0xFF1B142C, 0x0E4C1D95, 0x13FFFFFF, 0x244C1D95, 0x42DDD0FF, 0x3D4C1D95, 0x61DDD0FF, 0xFF4C1D95, 0xFFD93B77, 0xFFF2B63C));
        m.put("11", new PaletteColors("11", 0xFF0E7490, 0xFF0E7490, 0xFF8EEFFF, 0xFFCFFAFE, 0xFF083344, 0xFFECF8FA, 0xFF0F2127, 0x0E0E7490, 0x13FFFFFF, 0x240E7490, 0x3D8EEFFF, 0x3D0E7490, 0x5C8EEFFF, 0xFF0E7490, 0xFFF2B63C, 0xFFE05252));
        m.put("12", new PaletteColors("12", 0xFF065F46, 0xFF065F46, 0xFF86F5C4, 0xFFD1FAE5, 0xFF022C22, 0xFFECF7F2, 0xFF0E2019, 0x0E065F46, 0x13FFFFFF, 0x24065F46, 0x3D86F5C4, 0x3D065F46, 0x5C86F5C4, 0xFF065F46, 0xFFF2B63C, 0xFF0E84B8));
        m.put("13", new PaletteColors("13", 0xFF800020, 0xFF800020, 0xFFFFB3C4, 0xFFF9DCE3, 0xFF3B0010, 0xFFFBEEF2, 0xFF261018, 0x0E800020, 0x13FFFFFF, 0x24800020, 0x42FFB3C4, 0x3D800020, 0x61FFB3C4, 0xFF800020, 0xFFD93B77, 0xFFF2B63C));
        OFFICIAL_PALETTES = Collections.unmodifiableMap(m);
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

    public static int withAlpha(int color, int alpha0to255) {
        int a = Math.max(0, Math.min(255, alpha0to255));
        return (a << 24) | (color & 0x00FFFFFF);
    }

    public static int mixTonal(int fg, int alpha0to255) {
        return withAlpha(fg, alpha0to255);
    }
}
