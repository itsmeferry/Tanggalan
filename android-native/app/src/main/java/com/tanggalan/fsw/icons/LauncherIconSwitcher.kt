package com.tanggalan.fsw.icons

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager

/**
 * Switches between the 14 dynamic adaptive launcher icon activity-aliases
 * without clearing user data.
 */
object LauncherIconSwitcher {
    private val VALID_CODES = (0..13).map { it.toString().padStart(2, '0') }

    fun applyIcon(context: Context, paletteCode: String) {
        val safeCode = if (VALID_CODES.contains(paletteCode)) paletteCode else "00"
        val pm = context.packageManager
        for (code in VALID_CODES) {
            val component = ComponentName(context, "com.tanggalan.fsw.LauncherIcon$code")
            val state = if (code == safeCode) {
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED
            } else {
                PackageManager.COMPONENT_ENABLED_STATE_DISABLED
            }
            pm.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
        }
    }
}
