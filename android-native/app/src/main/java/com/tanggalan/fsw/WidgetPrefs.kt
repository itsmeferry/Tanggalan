package com.tanggalan.fsw

import android.content.Context

/**
 * Shared preference helper for Glance Month Widget background transparency (0..100).
 * Configured from Tanggalan Settings (S08) & Theme Studio (S07).
 */
object WidgetPrefs {
    private const val PREFS_NAME = "tanggalan_widget_prefs"
    private const val KEY_MONTH_WIDGET_OPACITY = "month_widget_opacity"
    const val DEFAULT_OPACITY = 92

    fun getMonthWidgetOpacity(context: Context): Int {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getInt(KEY_MONTH_WIDGET_OPACITY, DEFAULT_OPACITY).coerceIn(0, 100)
    }

    fun setMonthWidgetOpacity(context: Context, opacityPercent: Int) {
        val safe = opacityPercent.coerceIn(0, 100)
        context.applicationContext
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_MONTH_WIDGET_OPACITY, safe)
            .apply()
    }
}
