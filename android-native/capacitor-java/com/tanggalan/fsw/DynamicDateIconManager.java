package com.tanggalan.fsw;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import com.tanggalan.fsw.widgets.TanggalanWidgetSpec;
import com.tanggalan.fsw.widgets.WidgetPrefs;
import java.util.Calendar;
import java.util.Locale;

/**
 * TGL-054: Single source of truth for Tanggalan combined daily + palette launcher icons.
 * Manages all 14 palettes (00..13) x 31 dates (01..31) = 434 .DayIcon_{code}_{dd} aliases
 * so the main app icon ALWAYS displays BOTH today's date AND the active theme palette.
 * Only .DayIcon_00_01 starts enabled="true" in AndroidManifest.xml.
 * TGL-073: Also renders a full-bleed opaque TaskDescription icon so Android Recent Apps
 * never leaks white/transparent corners behind the app icon.
 */
public final class DynamicDateIconManager {
    public static final String PREFS_NAME = "tanggalan_icon_prefs";
    public static final String KEY_ICON_MODE = "icon_mode";
    public static final String KEY_ICON_PALETTE_CODE = "icon_palette_code";
    private static final String KEY_LEGACY_ICON_PALETTE = "icon_palette";
    public static final String KEY_AUTO_MONTHLY = "auto_monthly";
    private static final String KEY_LAST_ALIAS = "last_synced_alias";

    public static final String MODE_AUTO = "auto";
    public static final String MODE_PALETTE = "palette";
    public static final String DEFAULT_ALIAS = "com.tanggalan.fsw.DayIcon_00_01";
    private static final int TASK_ICON_SIZE_PX = 256;

    private DynamicDateIconManager() {}

    /**
     * TGL-073: Applies a full-bleed opaque square TaskDescription icon matching the active
     * palette and today's date so Android Recent Apps masks cleanly with zero white corners.
     */
    @SuppressWarnings("deprecation")
    public static void applyTaskDescription(Activity activity) {
        if (activity == null || activity.isFinishing()) return;
        try {
            String code = getEffectivePaletteCode(activity);
            TanggalanWidgetSpec.PaletteColors pal = TanggalanWidgetSpec.paletteForCode(code);
            boolean dark = WidgetPrefs.isDark(activity);
            int bgColor = 0xFF000000 | (pal.bg(dark) & 0x00FFFFFF);
            int day = todayDayOfMonth();
            Bitmap icon = renderFullBleedTaskIcon(day, pal, dark, bgColor);
            String label = activity.getString(R.string.app_name);
            activity.setTaskDescription(new ActivityManager.TaskDescription(label, icon, bgColor));
        } catch (Exception ignored) {
            // Safe no-op on restricted OEM ROMs.
        }
    }

    private static Bitmap renderFullBleedTaskIcon(
        int day,
        TanggalanWidgetSpec.PaletteColors pal,
        boolean dark,
        int opaqueBg
    ) {
        Bitmap bitmap = Bitmap.createBitmap(
            TASK_ICON_SIZE_PX, TASK_ICON_SIZE_PX, Bitmap.Config.ARGB_8888
        );
        Canvas canvas = new Canvas(bitmap);
        // Full-bleed edge-to-edge opaque background (zero transparent/white corners!)
        canvas.drawColor(opaqueBg);

        float scale = TASK_ICON_SIZE_PX / 1024f;
        canvas.scale(scale, scale);

        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.FILL);

        // Top capsule motif
        int capColor = dark
            ? TanggalanWidgetSpec.withAlpha(pal.primaryInkDark, 96)
            : pal.primaryContainer;
        paint.setColor(capColor);
        canvas.drawRoundRect(new RectF(260f, 188f, 764f, 286f), 49f, 49f, paint);

        // Crisp centered date numeral (1..31)
        Paint numPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        numPaint.setColor(pal.primaryInk(dark));
        numPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        numPaint.setTextAlign(Paint.Align.CENTER);
        numPaint.setTextSize(day < 10 ? 410f : 365f);
        Paint.FontMetrics fm = numPaint.getFontMetrics();
        float cy = 534f - (fm.ascent + fm.descent) * 0.5f;
        canvas.drawText(String.valueOf(day), 512f, cy, numPaint);

        // Bottom signature motif: pill + dot + dot (▬ ● ●)
        paint.setColor(dark ? pal.primaryInkDark : pal.dot1);
        canvas.drawRoundRect(new RectF(348f, 756f, 464f, 816f), 30f, 30f, paint);
        paint.setColor(pal.dot2);
        canvas.drawCircle(528f, 786f, 30f, paint);
        paint.setColor(pal.dot3);
        canvas.drawCircle(632f, 786f, 30f, paint);

        return bitmap;
    }

    public static String aliasClassName(String paletteCode, int day) {
        String safeCode = normalizePaletteCode(paletteCode);
        int safeDay = Math.max(1, Math.min(31, day));
        return String.format(Locale.US, "com.tanggalan.fsw.DayIcon_%s_%02d", safeCode, safeDay);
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

    public static String monthPaletteCode() {
        int month = Calendar.getInstance().get(Calendar.MONTH) + 1;
        return String.format(Locale.US, "%02d", Math.max(1, Math.min(12, month)));
    }

    public static boolean isAutoMonthly(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_AUTO_MONTHLY, false);
    }

    public static String getIconMode(Context context) {
        return isAutoMonthly(context) ? MODE_AUTO : MODE_PALETTE;
    }

    public static String getStoredPaletteCode(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String saved = prefs.getString(KEY_ICON_PALETTE_CODE, null);
        if (saved == null) {
            saved = prefs.getString(KEY_LEGACY_ICON_PALETTE, "00");
        }
        return normalizePaletteCode(saved);
    }

    public static String getEffectivePaletteCode(Context context) {
        return isAutoMonthly(context) ? monthPaletteCode() : getStoredPaletteCode(context);
    }

    /** Backwards-compatible getter returning the active palette code ("00".."13"). */
    public static String getIconPalette(Context context) {
        return getEffectivePaletteCode(context);
    }

    /**
     * Switches to explicit palette mode (auto_monthly = false) and enables
     * .DayIcon_{code}_{today} immediately, also refreshing the 1x1 widget.
     */
    public static boolean setPaletteMode(Context context, String code) {
        Context appContext = context.getApplicationContext();
        String safeCode = normalizePaletteCode(code);
        int today = todayDayOfMonth();
        String targetName = aliasClassName(safeCode, today);
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_ICON_MODE, MODE_PALETTE)
            .putString(KEY_ICON_PALETTE_CODE, safeCode)
            .putString(KEY_LEGACY_ICON_PALETTE, safeCode)
            .putBoolean(KEY_AUTO_MONTHLY, false)
            .apply();
        WidgetPrefs.refreshAllWidgets(appContext);
        boolean changed = applySingleEnabledAlias(appContext, targetName);
        prefs.edit().putString(KEY_LAST_ALIAS, targetName).apply();
        return changed;
    }

    /**
     * Switches to Nusantara auto-monthly mode (auto_monthly = true) where the palette
     * derives from the current month (01..12) and date updates automatically every midnight.
     */
    public static boolean setAutoMonthlyMode(Context context) {
        Context appContext = context.getApplicationContext();
        String monthCode = monthPaletteCode();
        int today = todayDayOfMonth();
        String targetName = aliasClassName(monthCode, today);
        SharedPreferences prefs = appContext.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_ICON_MODE, MODE_AUTO)
            .putString(KEY_ICON_PALETTE_CODE, monthCode)
            .putString(KEY_LEGACY_ICON_PALETTE, monthCode)
            .putBoolean(KEY_AUTO_MONTHLY, true)
            .apply();
        WidgetPrefs.refreshAllWidgets(appContext);
        boolean changed = applySingleEnabledAlias(appContext, targetName);
        prefs.edit().putString(KEY_LAST_ALIAS, targetName).apply();
        return changed;
    }

    /** Compatibility alias delegating to auto-monthly dynamic date mode. */
    public static boolean setDailyMode(Context context) {
        return setAutoMonthlyMode(context);
    }

    /**
     * Called on launch, resume, midnight worker, date/time/timezone change, boot,
     * and MY_PACKAGE_REPLACED. Recomputes today + stored paletteCode (or month palette
     * when auto_monthly == true) so neither color nor date ever reverts.
     */
    public static boolean sync(Context context) {
        Context appContext = context.getApplicationContext();
        SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);

        String effectiveCode = getEffectivePaletteCode(appContext);
        int today = todayDayOfMonth();
        String targetName = aliasClassName(effectiveCode, today);
        PackageManager pm = appContext.getPackageManager();
        ComponentName target = new ComponentName(appContext.getPackageName(), targetName);
        int targetState = pm.getComponentEnabledSetting(target);
        String lastAlias = prefs.getString(KEY_LAST_ALIAS, null);

        if (targetName.equals(lastAlias) && targetState == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            return false;
        }

        boolean changed = applySingleEnabledAlias(appContext, targetName);
        prefs.edit()
            .putString(KEY_ICON_MODE, isAutoMonthly(appContext) ? MODE_AUTO : MODE_PALETTE)
            .putString(KEY_ICON_PALETTE_CODE, effectiveCode)
            .putString(KEY_LEGACY_ICON_PALETTE, effectiveCode)
            .putString(KEY_LAST_ALIAS, targetName)
            .apply();
        return changed;
    }

    private static int todayDayOfMonth() {
        return Math.max(1, Math.min(31, Calendar.getInstance().get(Calendar.DAY_OF_MONTH)));
    }

    /** Enables strictly one alias out of the 434 registered (.DayIcon_00_01..DayIcon_13_31). */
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

        // Disable all other .DayIcon_{code}_{dd} aliases that aren't already disabled.
        for (int p = 0; p <= 13; p++) {
            String code = String.format(Locale.US, "%02d", p);
            for (int day = 1; day <= 31; day++) {
                String className = aliasClassName(code, day);
                if (className.equals(targetClassName)) continue;
                boolean startsEnabled = DEFAULT_ALIAS.equals(className);
                if (disableIfNeeded(pm, pkg, className, startsEnabled)) {
                    changed = true;
                }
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
