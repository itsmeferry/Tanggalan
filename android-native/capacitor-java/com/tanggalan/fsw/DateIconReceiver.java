package com.tanggalan.fsw;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import com.tanggalan.fsw.widgets.WidgetPrefs;

public class DateIconReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            DynamicDateIconManager.sync(context);
            WidgetPrefs.refreshAllWidgets(context);
            DateIconMidnightWorker.scheduleNextMidnight(context);
        }
    }
}
