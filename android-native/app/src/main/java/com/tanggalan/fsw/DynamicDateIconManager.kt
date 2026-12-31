package com.tanggalan.fsw

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import java.util.Calendar
import java.util.Locale

/**
 * Switches the active launcher <activity-alias> (.DayIcon01..DayIcon31)
 * to match Calendar.DAY_OF_MONTH using DONT_KILL_APP.
 * No-op if today's alias is already enabled and all others are disabled.
 */
object DynamicDateIconManager {
    private const val PREFS_NAME = "tanggalan_live_icon_prefs"
    private const val KEY_LAST_DAY = "last_synced_day"

    fun aliasClassName(day: Int): String {
        val safeDay = day.coerceIn(1, 31)
        return String.format(Locale.US, "com.tanggalan.fsw.DayIcon%02d", safeDay)
    }

    @JvmStatic
    fun sync(context: Context): Boolean {
        val appContext = context.applicationContext
        val today = Calendar.getInstance().get(Calendar.DAY_OF_MONTH).coerceIn(1, 31)
        val pm = appContext.packageManager
        val pkg = appContext.packageName

        val targetComponent = ComponentName(pkg, aliasClassName(today))
        val targetState = pm.getComponentEnabledSetting(targetComponent)

        val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val lastDay = prefs.getInt(KEY_LAST_DAY, -1)

        // Check if already synced to avoid unnecessary launcher refreshes
        if (lastDay == today && targetState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            return false
        }

        // Enable today's alias first so launcher never sees 0 enabled entry points
        if (targetState != PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            pm.setComponentEnabledSetting(
                targetComponent,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            )
        }

        // Disable the other 30 aliases
        for (day in 1..31) {
            if (day == today) continue
            val comp = ComponentName(pkg, aliasClassName(day))
            val currentState = pm.getComponentEnabledSetting(comp)
            val isExplicitlyDisabled =
                currentState == PackageManager.COMPONENT_ENABLED_STATE_DISABLED
            val isDefaultDisabled =
                day != 1 && currentState == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT
            if (!isExplicitlyDisabled && !isDefaultDisabled) {
                pm.setComponentEnabledSetting(
                    comp,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                )
            }
        }

        prefs.edit().putInt(KEY_LAST_DAY, today).apply()
        return true
    }
}
