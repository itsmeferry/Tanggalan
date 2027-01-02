package com.tanggalan.fsw.widgets

import android.appwidget.AppWidgetManager
import android.os.Bundle

/**
 * Approved Sesi #16 final widget visual spec:
 * - Uniform square-circle cells (incl. timeline start cap & today cap — NO mixed circles!)
 * - Continuous elapsed-days timeline band (day 1 -> today)
 * - High-contrast Dark Mode typography (#FFFFFF / #CBD5E1 / luminous primaryInkDark)
 * - Official 14 palettes (00..13), dynamic size buckets, and bitmap cache key builder.
 */
object TanggalanWidgetSpec {

    enum class CalendarSizeBucket {
        COMPACT_3X2,
        FULL_4X3,
        WIDE_4X4
    }

    data class PaletteColors(
        val code: String,
        val primary: Int,
        val primaryInkLight: Int,
        val primaryInkDark: Int,
        val primaryContainer: Int,
        val onPrimaryContainer: Int,
        val bgLight: Int,
        val bgDark: Int,
        val cellTintLight: Int,
        val cellTintDark: Int,
        val timelineBandLight: Int,
        val timelineBandDark: Int,
        val timelineCapLight: Int,
        val timelineCapDark: Int,
        val dot1: Int,
        val dot2: Int,
        val dot3: Int
    )

    // High-contrast shared text colors (especially Dark Mode)
    const val INK_LIGHT = 0xFF111827.toInt()
    const val MUTED_LIGHT = 0xFF4A5A6D.toInt()
    const val HOLIDAY_LIGHT = 0xFFD42F2F.toInt()
    const val CUTI_LIGHT = 0xFF9D6200.toInt()

    const val INK_DARK = 0xFFFFFFFF.toInt()
    const val MUTED_DARK = 0xFFCBD5E1.toInt()
    const val HOLIDAY_DARK = 0xFFFF9494.toInt()
    const val CUTI_DARK = 0xFFFFE082.toInt()

    const val OUT_OF_MONTH_ALPHA_LIGHT = 0.34f
    const val OUT_OF_MONTH_ALPHA_DARK = 0.48f

    // Uniform square-circle corner radii (dp) for ALL cells, caps, and timeline outer edges
    const val CELL_CORNER_RADIUS_DP_FULL = 13f
    const val CELL_CORNER_RADIUS_DP_COMPACT = 10f

    val OFFICIAL_PALETTES: Map<String, PaletteColors> = mapOf(
        "00" to PaletteColors("00", 0xFF006A6A.toInt(), 0xFF006A6A.toInt(), 0xFF7AF0F0.toInt(), 0xFFB8EFEF.toInt(), 0xFF002020.toInt(), 0xFFEEF8F8.toInt(), 0xFF121E22.toInt(), 0x0E006A6A, 0x13FFFFFF, 0x24006A6A, 0x3D7AF0F0, 0x3D006A6A, 0x5C7AF0F0, 0xFF006A6A.toInt(), 0xFFE05252.toInt(), 0xFFF2B63C.toInt()),
        "01" to PaletteColors("01", 0xFF1E40AF.toInt(), 0xFF1E40AF.toInt(), 0xFFA8C5FF.toInt(), 0xFFDBE6FF.toInt(), 0xFF0B1D51.toInt(), 0xFFEFF3FD.toInt(), 0xFF12192C.toInt(), 0x0E1E40AF, 0x13FFFFFF, 0x241E40AF, 0x40A8C5FF, 0x3D1E40AF, 0x61A8C5FF, 0xFF1E40AF.toInt(), 0xFFF2B63C.toInt(), 0xFFE05252.toInt()),
        "02" to PaletteColors("02", 0xFF9F1239.toInt(), 0xFF9F1239.toInt(), 0xFFFFB4C6.toInt(), 0xFFFFE4E6.toInt(), 0xFF4C0519.toInt(), 0xFFFDF0F3.toInt(), 0xFF281219.toInt(), 0x0E9F1239, 0x13FFFFFF, 0x249F1239, 0x3DFFB4C6, 0x3D9F1239, 0x5CFFB4C6, 0xFF9F1239.toInt(), 0xFFF2B63C.toInt(), 0xFF0E84B8.toInt()),
        "03" to PaletteColors("03", 0xFF0F766E.toInt(), 0xFF0F766E.toInt(), 0xFF7BF2E2.toInt(), 0xFFCCFBF1.toInt(), 0xFF042F2E.toInt(), 0xFFEEFAF8.toInt(), 0xFF0F2221.toInt(), 0x0E0F766E, 0x13FFFFFF, 0x240F766E, 0x3D7BF2E2, 0x3D0F766E, 0x5C7BF2E2, 0xFF0F766E.toInt(), 0xFFF2B63C.toInt(), 0xFFE05252.toInt()),
        "04" to PaletteColors("04", 0xFF78350F.toInt(), 0xFF78350F.toInt(), 0xFFFDE08D.toInt(), 0xFFFEF3C7.toInt(), 0xFF451A03.toInt(), 0xFFFBF5EC.toInt(), 0xFF241910.toInt(), 0x0E78350F, 0x13FFFFFF, 0x2478350F, 0x3DFDE08D, 0x3D78350F, 0x5CFDE08D, 0xFF78350F.toInt(), 0xFFE05252.toInt(), 0xFF0E84B8.toInt()),
        "05" to PaletteColors("05", 0xFF166534.toInt(), 0xFF166534.toInt(), 0xFF86F5B5.toInt(), 0xFFD1F7DE.toInt(), 0xFF06331A.toInt(), 0xFFEEF8F1.toInt(), 0xFF102017.toInt(), 0x0E166534, 0x13FFFFFF, 0x24166534, 0x3D86F5B5, 0x3D166534, 0x5C86F5B5, 0xFF166534.toInt(), 0xFFF2B63C.toInt(), 0xFF0E84B8.toInt()),
        "06" to PaletteColors("06", 0xFFC2410C.toInt(), 0xFFC2410C.toInt(), 0xFFFFCC99.toInt(), 0xFFFFEDD5.toInt(), 0xFF431407.toInt(), 0xFFFEF4EC.toInt(), 0xFF281810.toInt(), 0x0EC2410C, 0x13FFFFFF, 0x24C2410C, 0x3DFFCC99, 0x3DC2410C, 0x5CFFCC99, 0xFFC2410C.toInt(), 0xFF0E84B8.toInt(), 0xFFF2B63C.toInt()),
        "07" to PaletteColors("07", 0xFF1D4ED8.toInt(), 0xFF1D4ED8.toInt(), 0xFFA8CCFF.toInt(), 0xFFDBEAFE.toInt(), 0xFF172554.toInt(), 0xFFEDF3FE.toInt(), 0xFF10192D.toInt(), 0x0E1D4ED8, 0x13FFFFFF, 0x241D4ED8, 0x40A8CCFF, 0x3D1D4ED8, 0x61A8CCFF, 0xFF1D4ED8.toInt(), 0xFFF2B63C.toInt(), 0xFFE05252.toInt()),
        "08" to PaletteColors("08", 0xFFB91C1C.toInt(), 0xFFB91C1C.toInt(), 0xFFFFA4A4.toInt(), 0xFFFEE2E2.toInt(), 0xFF450A0A.toInt(), 0xFFFDF0F0.toInt(), 0xFF281316.toInt(), 0x0EB91C1C, 0x13FFFFFF, 0x24B91C1C, 0x3DFFA4A4, 0x3DB91C1C, 0x5CFFA4A4, 0xFFB91C1C.toInt(), 0xFFF2B63C.toInt(), 0xFF1E40AF.toInt()),
        "09" to PaletteColors("09", 0xFF92400E.toInt(), 0xFF92400E.toInt(), 0xFFFDE08D.toInt(), 0xFFFEF3C7.toInt(), 0xFF451A03.toInt(), 0xFFFCF4EA.toInt(), 0xFF261A10.toInt(), 0x0E92400E, 0x13FFFFFF, 0x2492400E, 0x3DFDE08D, 0x3D92400E, 0x5CFDE08D, 0xFF92400E.toInt(), 0xFFE05252.toInt(), 0xFF166534.toInt()),
        "10" to PaletteColors("10", 0xFF4C1D95.toInt(), 0xFF4C1D95.toInt(), 0xFFDDD0FF.toInt(), 0xFFEDE9FE.toInt(), 0xFF2E1065.toInt(), 0xFFF3EFFD.toInt(), 0xFF1B142C.toInt(), 0x0E4C1D95, 0x13FFFFFF, 0x244C1D95, 0x42DDD0FF, 0x3D4C1D95, 0x61DDD0FF, 0xFF4C1D95.toInt(), 0xFFD93B77.toInt(), 0xFFF2B63C.toInt()),
        "11" to PaletteColors("11", 0xFF0E7490.toInt(), 0xFF0E7490.toInt(), 0xFF8EEFFF.toInt(), 0xFFCFFAFE.toInt(), 0xFF083344.toInt(), 0xFFECF8FA.toInt(), 0xFF0F2127.toInt(), 0x0E0E7490, 0x13FFFFFF, 0x240E7490, 0x3D8EEFFF, 0x3D0E7490, 0x5C8EEFFF, 0xFF0E7490.toInt(), 0xFFF2B63C.toInt(), 0xFFE05252.toInt()),
        "12" to PaletteColors("12", 0xFF065F46.toInt(), 0xFF065F46.toInt(), 0xFF86F5C4.toInt(), 0xFFD1FAE5.toInt(), 0xFF022C22.toInt(), 0xFFECF7F2.toInt(), 0xFF0E2019.toInt(), 0x0E065F46, 0x13FFFFFF, 0x24065F46, 0x3D86F5C4, 0x3D065F46, 0x5C86F5C4, 0xFF065F46.toInt(), 0xFFF2B63C.toInt(), 0xFF0E84B8.toInt()),
        "13" to PaletteColors("13", 0xFF800020.toInt(), 0xFF800020.toInt(), 0xFFFFB3C4.toInt(), 0xFFF9DCE3.toInt(), 0xFF3B0010.toInt(), 0xFFFBEEF2.toInt(), 0xFF261018.toInt(), 0x0E800020, 0x13FFFFFF, 0x24800020, 0x42FFB3C4, 0x3D800020, 0x61FFB3C4, 0xFF800020.toInt(), 0xFFD93B77.toInt(), 0xFFF2B63C.toInt()),
    )

    fun resolveSizeBucket(options: Bundle?): CalendarSizeBucket {
        if (options == null) return CalendarSizeBucket.FULL_4X3
        val minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
        val minH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 220)
        return when {
            minW < 245 || minH < 175 -> CalendarSizeBucket.COMPACT_3X2
            minW >= 320 && minH >= 285 -> CalendarSizeBucket.WIDE_4X4
            else -> CalendarSizeBucket.FULL_4X3
        }
    }

    fun buildCacheKey(
        year: Int,
        month: Int,
        todayDay: Int,
        paletteCode: String,
        isDark: Boolean,
        bucket: CalendarSizeBucket,
        alphaPercent: Int,
        textScalePercent: Int,
        dataHash: Int
    ): String = "$year-$month-$todayDay-$paletteCode-$isDark-${bucket.name}-$alphaPercent-$textScalePercent-$dataHash"

    const val MAX_BITMAP_WIDTH_PX = 720
    const val UPDATE_DEBOUNCE_MS = 250L
}
