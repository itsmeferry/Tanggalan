package com.tanggalan.fsw;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import com.tanggalan.fsw.widgets.WidgetPrefs;
import java.util.Calendar;
import java.util.Locale;

/**
 * TGL-050: Single source of truth for Tanggalan dynamic daily launcher icons.
 * Strictly manages ONLY the 31 .DayIcon01..31 aliases so the main app icon
 * always displays today's date (1..31). Theme-colored icon rendering lives in
 * the 1x1 home screen widget (DateIconWidgetReceiver).
 */
public final class DynamicDateIconManager {
    public static final String PREFS_NAME = "tanggalan_icon_prefs";
    public static final String KEY_ICON_MODE = "icon_mode";
    public static final String KEY_ICON_PALETTE = "icon_palette";
    private static final String KEY_LAST_DAY = "last_synced_day";

    public static final String MODE_DAILY = "daily";

    private DynamicDateIconManager() {}

    public static String dayAliasClassName(int day) {
        int safeDay = Math.max(1, Math.min(31, day));
        return String.format(Locale.US, "com.tanggalan.fsw.DayIcon%02d", safeDay);
    }

    public static String normalizePaletteCode(String code) {
        if (code == null) return "00";
        try {
            int parsed = Integer.parseInt(code.trim());
            return String.format(Locale.US, "%02d", Math.max(0, Math.min(13, parsed)));
        } catch (NumberFormatException ignored) {
            return "00";
        }
    }

    public static String getIconMode(Context context) {
        return MODE_DAILY;
    }

    public static String getIconPalette(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return normalizePaletteCode(prefs.getString(KEY_ICON_PALETTE, "00"));
    }

    /**
     * Records the chosen palette code and refreshes the 1x1 dynamic widget
     * while keeping the main launcher icon in daily date mode (.DayIcon01..31).
     */
    public static boolean setPaletteMode(Context context, String code) {
        Context appContext = context.getApplicationContext();
        String safeCode = normalizePaletteCode(code);
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_ICON_MODE, MODE_DAILY)
            .putString(KEY_ICON_PALETTE, safeCode)
            .apply();
        WidgetPrefs.refreshAllWidgets(appContext);
        return setDailyMode(appContext);
    }

    /** Ensures today's .DayIcon01..31 alias is active. */
    public static boolean setDailyMode(Context context) {
        Context appContext = context.getApplicationContext();
        int today = todayDayOfMonth();
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_ICON_MODE, MODE_DAILY)
            .putInt(KEY_LAST_DAY, -1)
            .apply();
        boolean changed = applySingleEnabledAlias(appContext, dayAliasClassName(today));
        prefs.edit().putInt(KEY_LAST_DAY, today).apply();
        return changed;
    }

    /**
     * Called on launch, resume, midnight worker, date/time/timezone change, boot,
     * and MY_PACKAGE_REPLACED. Always keeps .DayIconXX aligned with today.
     */
    public static boolean sync(Context context) {
        Context appContext = context.getApplicationContext();
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);

        int today = todayDayOfMonth();
        String targetName = dayAliasClassName(today);
        PackageManager pm = appContext.getPackageManager();
        ComponentName target = new ComponentName(appContext.getPackageName(), targetName);
        int targetState = pm.getComponentEnabledSetting(target);
        int lastDay = prefs.getInt(KEY_LAST_DAY, -1);

        if (lastDay == today && targetState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            return false;
        }

        boolean changed = applySingleEnabledAlias(appContext, targetName);
        prefs.edit()
            .putString(KEY_ICON_MODE, MODE_DAILY)
            .putInt(KEY_LAST_DAY, today)
            .apply();
        return changed;
    }

    private static int todayDayOfMonth() {
        return Math.max(1, Math.min(31, Calendar.getInstance().get(Calendar.DAY_OF_MONTH)));
    }

    /** Enables strictly one alias out of the 31 registered (.DayIcon01..31). */
    private static boolean applySingleEnabledAlias(Context appContext, String targetClassName) {
        PackageManager pm = appContext.getPackageManager();
        String pkg = appContext.getPackageName();
        boolean changed = false;

        // Enable target first so launcher never sees zero active entry points.
        ComponentName target = new ComponentName(pkg, targetClassName);
        if (pm.getComponentEnabledSetting(target) != PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            pm.setComponentEnabledSetting(
                target,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            );
            changed = true;
        }

        // Disable all other daily aliases (.DayIcon01..31)
        for (int day = 1; day <= 31; day++) {
            String className = dayAliasClassName(day);
            if (className.equals(targetClassName)) continue;
            // Only .DayIcon01 starts enabled="true" in AndroidManifest.xml
            if (disableIfNeeded(pm, pkg, className, day == 1)) {
                changed = true;
            }
        }

        return changed;
    }

    private static boolean disableIfNeeded(
        PackageManager pm,
        String pkg,
        String className,
        boolean startsEnabledInManifest
    ) {
        ComponentName comp = new ComponentName(pkg, className);
        int state = pm.getComponentEnabledSetting(comp);
        if (state == PackageManager.COMPONENT_ENABLED_STATE_DISABLED) return false;
        if (!startsEnabledInManifest && state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) {
            return false;
        }
        pm.setComponentEnabledSetting(
            comp,
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        );
        return true;
    }
}
