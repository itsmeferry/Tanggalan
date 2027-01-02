package com.tanggalan.fsw;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import java.util.Calendar;
import java.util.Locale;

/**
 * Single source of truth for Tanggalan dynamic launcher icons (45 aliases total):
 * - Daily mode ("daily", default): .DayIcon01..31 follows today's date.
 * - Palette mode ("palette"): .LauncherIcon00..13 matches the chosen global theme
 *   and is preserved across midnight, reboot, timezone change, and app update.
 */
public final class DynamicDateIconManager {
    public static final String PREFS_NAME = "tanggalan_icon_prefs";
    public static final String KEY_ICON_MODE = "icon_mode";
    public static final String KEY_ICON_PALETTE = "icon_palette";
    private static final String KEY_LAST_DAY = "last_synced_day";

    public static final String MODE_DAILY = "daily";
    public static final String MODE_PALETTE = "palette";

    private DynamicDateIconManager() {}

    public static String dayAliasClassName(int day) {
        int safeDay = Math.max(1, Math.min(31, day));
        return String.format(Locale.US, "com.tanggalan.fsw.DayIcon%02d", safeDay);
    }

    public static String paletteAliasClassName(String code) {
        int num = parsePaletteNumber(code);
        return String.format(Locale.US, "com.tanggalan.fsw.LauncherIcon%02d", num);
    }

    public static String normalizePaletteCode(String code) {
        return String.format(Locale.US, "%02d", parsePaletteNumber(code));
    }

    private static int parsePaletteNumber(String code) {
        if (code == null) return 0;
        try {
            int parsed = Integer.parseInt(code.trim());
            return Math.max(0, Math.min(13, parsed));
        } catch (NumberFormatException ignored) {
            return 0;
        }
    }

    public static String getIconMode(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String mode = prefs.getString(KEY_ICON_MODE, MODE_DAILY);
        return MODE_PALETTE.equals(mode) ? MODE_PALETTE : MODE_DAILY;
    }

    public static String getIconPalette(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return normalizePaletteCode(prefs.getString(KEY_ICON_PALETTE, "00"));
    }

    /** Switches to palette mode (.LauncherIcon00..13) and disables all other 44 aliases. */
    public static boolean setPaletteMode(Context context, String code) {
        Context appContext = context.getApplicationContext();
        String safeCode = normalizePaletteCode(code);
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_ICON_MODE, MODE_PALETTE)
            .putString(KEY_ICON_PALETTE, safeCode)
            .apply();
        return applySingleEnabledAlias(appContext, paletteAliasClassName(safeCode));
    }

    /** Switches back to daily auto mode (.DayIcon01..31) and activates today's icon. */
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
     * and MY_PACKAGE_REPLACED. Never overwrites a user-selected palette icon.
     */
    public static boolean sync(Context context) {
        Context appContext = context.getApplicationContext();
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String mode = getIconMode(appContext);

        if (MODE_PALETTE.equals(mode)) {
            String paletteCode = getIconPalette(appContext);
            String targetName = paletteAliasClassName(paletteCode);
            return applySingleEnabledAlias(appContext, targetName);
        }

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
        prefs.edit().putInt(KEY_LAST_DAY, today).apply();
        return changed;
    }

    private static int todayDayOfMonth() {
        return Math.max(1, Math.min(31, Calendar.getInstance().get(Calendar.DAY_OF_MONTH)));
    }

    /** Enables exactly one alias out of the 45 registered (.DayIcon01..31 + .LauncherIcon00..13). */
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

        // Disable all other palette aliases (.LauncherIcon00..13)
        for (int i = 0; i <= 13; i++) {
            String code = String.format(Locale.US, "%02d", i);
            String className = paletteAliasClassName(code);
            if (className.equals(targetClassName)) continue;
            if (disableIfNeeded(pm, pkg, className, false)) {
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
