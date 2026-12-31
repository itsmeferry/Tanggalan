package com.tanggalan.fsw;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import java.util.Calendar;
import java.util.Locale;

/**
 * Java compilation counterpart for Capacitor's Java-based Android build.
 * Switches .DayIcon01..DayIcon31 via PackageManager.setComponentEnabledSetting() with DONT_KILL_APP.
 */
public final class DynamicDateIconManager {
    private static final String PREFS_NAME = "tanggalan_live_icon_prefs";
    private static final String KEY_LAST_DAY = "last_synced_day";

    private DynamicDateIconManager() {}

    public static String aliasClassName(int day) {
        int safeDay = Math.max(1, Math.min(31, day));
        return String.format(Locale.US, "com.tanggalan.fsw.DayIcon%02d", safeDay);
    }

    public static boolean sync(Context context) {
        Context appContext = context.getApplicationContext();
        int today = Math.max(1, Math.min(31, Calendar.getInstance().get(Calendar.DAY_OF_MONTH)));
        PackageManager pm = appContext.getPackageManager();
        String pkg = appContext.getPackageName();

        ComponentName target = new ComponentName(pkg, aliasClassName(today));
        int targetState = pm.getComponentEnabledSetting(target);

        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int lastDay = prefs.getInt(KEY_LAST_DAY, -1);

        if (lastDay == today && targetState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            return false;
        }

        if (targetState != PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            pm.setComponentEnabledSetting(
                target,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            );
        }

        for (int day = 1; day <= 31; day++) {
            if (day == today) continue;
            ComponentName comp = new ComponentName(pkg, aliasClassName(day));
            int currentState = pm.getComponentEnabledSetting(comp);
            boolean explicitlyDisabled =
                currentState == PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            boolean defaultDisabled =
                day != 1 && currentState == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT;
            if (!explicitlyDisabled && !defaultDisabled) {
                pm.setComponentEnabledSetting(
                    comp,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                );
            }
        }

        prefs.edit().putInt(KEY_LAST_DAY, today).apply();
        return true;
    }
}
