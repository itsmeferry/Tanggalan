package com.tanggalan.fsw.widgets

import android.graphics.Color

/**
 * Spesifikasi resmi 4 widget Tanggalan (Sesi #19 · v0.2.5-beta, VC 28).
 * SELURUH background widget kini 100% SOLID (alpha = 255, tanpa transparansi),
 * no border, dan kontras tinggi Light/Dark mengikuti palet aktif.
 */
object TanggalanWidgetSpec {
    const val WIDGET_COUNT = 4
    const val IS_SOLID_BACKGROUND = true
    const val SURFACE_ALPHA = 255

    // Rasio terkunci 1:1 terhadap pengukuran home screen Android
    const val RATIO_1X1 = 1.00f
    const val RATIO_3X1 = 2.87f
    const val RATIO_SPLIT_4X2 = 2.12f
    const val RATIO_MONTHLY_4X3 = 1.25f

    // Split 70:30 weights
    const val SPLIT_CALENDAR_WEIGHT = 7f
    const val SPLIT_PILLS_WEIGHT = 3f

    data class WidgetPalette(
        val bgLight: Int,
        val bgDark: Int,
        val inkLight: Int,
        val inkDark: Int,
        val mutedLight: Int,
        val mutedDark: Int,
        val primary: Int,
        val primaryInkDark: Int,
        val badgeBgLight: Int,
        val badgeBgDark: Int,
        val cellLight: Int,
        val cellDark: Int,
        val footLight: Int,
        val footDark: Int,
        val timelineBandLight: Int,
        val timelineBandDark: Int,
        val holidaySoftLight: Int,
        val holidaySoftDark: Int,
        val holidayTextLight: Int,
        val holidayTextDark: Int,
        val cutiSoftLight: Int,
        val cutiSoftDark: Int,
        val cutiTextLight: Int,
        val cutiTextDark: Int
    )

    val defaultJanJatim = WidgetPalette(
        bgLight = Color.parseColor("#FFF0F4FB"),
        bgDark = Color.parseColor("#FF141C2B"),
        inkLight = Color.parseColor("#FF111827"),
        inkDark = Color.parseColor("#FFFFFFFF"),
        mutedLight = Color.parseColor("#FF4A5A6D"),
        mutedDark = Color.parseColor("#FFCBD5E1"),
        primary = Color.parseColor("#FF1E40AF"),
        primaryInkDark = Color.parseColor("#FFA8C5FF"),
        badgeBgLight = Color.parseColor("#FFDBE6FF"),
        badgeBgDark = Color.parseColor("#FF2A364E"),
        cellLight = Color.parseColor("#FFE2E9F6"),
        cellDark = Color.parseColor("#FF212C42"),
        footLight = Color.parseColor("#FFDCE6F6"),
        footDark = Color.parseColor("#FF22304A"),
        timelineBandLight = Color.parseColor("#FFCDDBF4"),
        timelineBandDark = Color.parseColor("#FF253A63"),
        holidaySoftLight = Color.parseColor("#FFFCE3E3"),
        holidaySoftDark = Color.parseColor("#FF44232A"),
        holidayTextLight = Color.parseColor("#FFD42F2F"),
        holidayTextDark = Color.parseColor("#FFFF9494"),
        cutiSoftLight = Color.parseColor("#FFFBF0D3"),
        cutiSoftDark = Color.parseColor("#FF3E331A"),
        cutiTextLight = Color.parseColor("#FF9A6100"),
        cutiTextDark = Color.parseColor("#FFFFE082")
    )
}
