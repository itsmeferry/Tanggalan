package com.tanggalan.fsw

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Syncs Tanggalan's live daily launcher icon on date, time, timezone, and boot events.
 */
class DateIconReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        when (action) {
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> {
                DynamicDateIconManager.sync(context)
                DateIconMidnightWorker.scheduleNextMidnight(context)
            }
        }
    }
}
