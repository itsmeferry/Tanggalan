package com.tanggalan.fsw.notifications

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

const val CHANNEL_DAILY_SUMMARY = "tanggalan_daily_summary"
const val CHANNEL_EVENT_REMINDER = "tanggalan_event_reminder"

class SummaryNotificationWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        ensureChannels(applicationContext)
        val nm = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val title = inputData.getString("title") ?: "Tanggalan Hari Ini"
        val body = inputData.getString("body") ?: "Buka aplikasi untuk melihat Weton, Hijriah, dan agenda hari ini."

        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_DAILY_SUMMARY)
            .setSmallIcon(android.R.drawable.ic_menu_today)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .build()

        nm.notify(1001, notification)
        return Result.success()
    }

    companion object {
        fun scheduleMorningSummary(context: Context) {
            val request = PeriodicWorkRequestBuilder<SummaryNotificationWorker>(24, TimeUnit.HOURS).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "tanggalan_morning_summary",
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
        }
    }
}

class EventReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        ensureChannels(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val eventId = intent.getStringExtra("event_id") ?: "0"
        val title = intent.getStringExtra("title") ?: "Pengingat Tanggalan"
        val body = intent.getStringExtra("body") ?: "Acara terjadwal akan segera dimulai."

        val notification = NotificationCompat.Builder(context, CHANNEL_EVENT_REMINDER)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()

        nm.notify(eventId.hashCode(), notification)
    }

    companion object {
        fun scheduleExactReminder(
            context: Context,
            eventId: String,
            title: String,
            body: String,
            triggerAtMillis: Long
        ) {
            val alarm = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, EventReminderReceiver::class.java).apply {
                putExtra("event_id", eventId)
                putExtra("title", title)
                putExtra("body", body)
            }
            val pi = PendingIntent.getBroadcast(
                context,
                eventId.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
        }
    }
}

private fun ensureChannels(context: Context) {
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.createNotificationChannel(
        NotificationChannel(CHANNEL_DAILY_SUMMARY, "Ringkasan Harian", NotificationManager.IMPORTANCE_DEFAULT)
    )
    nm.createNotificationChannel(
        NotificationChannel(CHANNEL_EVENT_REMINDER, "Pengingat Acara", NotificationManager.IMPORTANCE_HIGH)
    )
}
