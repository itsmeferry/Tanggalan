package com.tanggalan.fsw.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import com.tanggalan.fsw.MainActivity;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Shared preference store & formatting helpers for Tanggalan native RemoteViews widgets.
 * Synced live from WebView via TanggalanUpdate.setWidgetOpacity / syncWidgetData.
 */
public final class WidgetPrefs {
    public static final String PREFS_NAME = "tanggalan_widget_prefs";

    public static final String KEY_MONTH_OPACITY = "month_widget_opacity";
    public static final String KEY_THEME_PRIMARY = "theme_primary";
    public static final String KEY_NEXT_HOLIDAY_TITLE = "next_holiday_title";
    public static final String KEY_NEXT_HOLIDAY_DATE = "next_holiday_date";
    public static final String KEY_NEXT_EVENT_TITLE = "next_event_title";
    public static final String KEY_NEXT_EVENT_DATE = "next_event_date";
    public static final String KEY_HIJRI_TEXT = "hijri_text";
    public static final String KEY_HIJRI_SYNC_DAY = "hijri_sync_day";
    public static final String KEY_WETON_TEXT = "weton_text";
    public static final String KEY_WETON_SYNC_DAY = "weton_sync_day";
    public static final String KEY_IS_DARK = "is_dark";
    public static final String KEY_HAS_DARK_PREF = "has_dark_pref";
    public static final String KEY_ICON_PALETTE_CODE = "icon_palette_code";
    public static final String KEY_ICON_SURFACE = "surface";
    public static final String KEY_ICON_PRIMARY = "primary";
    public static final String KEY_ICON_PRIMARY_CONTAINER = "primaryContainer";
    public static final String KEY_ICON_DOT1 = "dot1";
    public static final String KEY_ICON_DOT2 = "dot2";
    public static final String KEY_ICON_DOT3 = "dot3";

    public static final int DEFAULT_OPACITY = 92;
    public static final String DEFAULT_PRIMARY = "#006A6A";
    public static final String DEFAULT_SURFACE = "#F2FBFB";
    public static final String DEFAULT_PRIMARY_CONTAINER = "#CCF4F3";
    public static final String DEFAULT_DOT1 = "#0F766E";
    public static final String DEFAULT_DOT2 = "#D97706";
    public static final String DEFAULT_DOT3 = "#F59E0B";

    private static final String[] DAYS_ID = {
        "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"
    };
    private static final String[] MONTHS_ID = {
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    };
    private static final String[] MONTHS_SHORT_ID = {
        "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
        "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    };
    private static final String[] PASARAN = {
        "Legi", "Pahing", "Pon", "Wage", "Kliwon"
    };

    private WidgetPrefs() {}

    public static SharedPreferences prefs(Context context) {
        return context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static int getOpacity(Context context) {
        int val = prefs(context).getInt(KEY_MONTH_OPACITY, DEFAULT_OPACITY);
        return Math.max(0, Math.min(100, val));
    }

    public static void setOpacity(Context context, int opacity) {
        int clamped = Math.max(0, Math.min(100, opacity));
        prefs(context).edit().putInt(KEY_MONTH_OPACITY, clamped).apply();
        refreshAllWidgets(context);
    }

    public static void saveSyncData(
        Context context,
        String themePrimary,
        String nextHolidayTitle,
        String nextHolidayDate,
        String nextEventTitle,
        String nextEventDate,
        String hijriText,
        String wetonText,
        Boolean isDark,
        String iconPaletteCode,
        String iconSurface,
        String iconPrimary,
        String iconPrimaryContainer,
        String iconDot1,
        String iconDot2,
        String iconDot3
    ) {
        String todayKey = todayIsoKey();
        SharedPreferences.Editor ed = prefs(context).edit();
        if (themePrimary != null && !themePrimary.trim().isEmpty()) {
            ed.putString(KEY_THEME_PRIMARY, themePrimary.trim());
        }
        if (nextHolidayTitle != null) {
            ed.putString(KEY_NEXT_HOLIDAY_TITLE, nextHolidayTitle.trim());
        }
        if (nextHolidayDate != null) {
            ed.putString(KEY_NEXT_HOLIDAY_DATE, nextHolidayDate.trim());
        }
        if (nextEventTitle != null) {
            ed.putString(KEY_NEXT_EVENT_TITLE, nextEventTitle.trim());
        }
        if (nextEventDate != null) {
            ed.putString(KEY_NEXT_EVENT_DATE, nextEventDate.trim());
        }
        if (hijriText != null && !hijriText.trim().isEmpty()) {
            ed.putString(KEY_HIJRI_TEXT, hijriText.trim());
            ed.putString(KEY_HIJRI_SYNC_DAY, todayKey);
        }
        if (wetonText != null && !wetonText.trim().isEmpty()) {
            ed.putString(KEY_WETON_TEXT, wetonText.trim());
            ed.putString(KEY_WETON_SYNC_DAY, todayKey);
        }
        if (isDark != null) {
            ed.putBoolean(KEY_IS_DARK, isDark);
            ed.putBoolean(KEY_HAS_DARK_PREF, true);
        }
        if (iconPaletteCode != null && !iconPaletteCode.trim().isEmpty()) {
            ed.putString(KEY_ICON_PALETTE_CODE, iconPaletteCode.trim());
        }
        if (iconSurface != null && !iconSurface.trim().isEmpty()) {
            ed.putString(KEY_ICON_SURFACE, iconSurface.trim());
        }
        if (iconPrimary != null && !iconPrimary.trim().isEmpty()) {
            ed.putString(KEY_ICON_PRIMARY, iconPrimary.trim());
        }
        if (iconPrimaryContainer != null && !iconPrimaryContainer.trim().isEmpty()) {
            ed.putString(KEY_ICON_PRIMARY_CONTAINER, iconPrimaryContainer.trim());
        }
        if (iconDot1 != null && !iconDot1.trim().isEmpty()) {
            ed.putString(KEY_ICON_DOT1, iconDot1.trim());
        }
        if (iconDot2 != null && !iconDot2.trim().isEmpty()) {
            ed.putString(KEY_ICON_DOT2, iconDot2.trim());
        }
        if (iconDot3 != null && !iconDot3.trim().isEmpty()) {
            ed.putString(KEY_ICON_DOT3, iconDot3.trim());
        }
        ed.apply();
        refreshAllWidgets(context);
    }

    private static int parseColorPref(Context context, String key, String fallback) {
        String raw = prefs(context).getString(key, fallback);
        try {
            return Color.parseColor(raw);
        } catch (Exception ignored) {
            return Color.parseColor(fallback);
        }
    }

    public static int getIconSurfaceColor(Context context) {
        return parseColorPref(context, KEY_ICON_SURFACE, DEFAULT_SURFACE);
    }

    public static int getIconPrimaryColor(Context context) {
        return parseColorPref(context, KEY_ICON_PRIMARY, DEFAULT_PRIMARY);
    }

    public static int getIconPrimaryContainerColor(Context context) {
        return parseColorPref(context, KEY_ICON_PRIMARY_CONTAINER, DEFAULT_PRIMARY_CONTAINER);
    }

    public static int getIconDot1Color(Context context) {
        return parseColorPref(context, KEY_ICON_DOT1, DEFAULT_DOT1);
    }

    public static int getIconDot2Color(Context context) {
        return parseColorPref(context, KEY_ICON_DOT2, DEFAULT_DOT2);
    }

    public static int getIconDot3Color(Context context) {
        return parseColorPref(context, KEY_ICON_DOT3, DEFAULT_DOT3);
    }

    public static boolean isDark(Context context) {
        SharedPreferences sp = prefs(context);
        if (sp.getBoolean(KEY_HAS_DARK_PREF, false)) {
            return sp.getBoolean(KEY_IS_DARK, false);
        }
        int uiMode = context.getResources().getConfiguration().uiMode
            & Configuration.UI_MODE_NIGHT_MASK;
        return uiMode == Configuration.UI_MODE_NIGHT_YES;
    }

    public static int getPrimaryColor(Context context) {
        String raw = prefs(context).getString(KEY_THEME_PRIMARY, DEFAULT_PRIMARY);
        try {
            return Color.parseColor(raw);
        } catch (Exception ignored) {
            return Color.parseColor(DEFAULT_PRIMARY);
        }
    }

    /** Lifts accent ink color slightly in Dark Mode for crisp legibility on #181D27. */
    public static int getAccentInk(int primary, boolean dark) {
        if (!dark) return primary;
        int r = (Color.red(primary) + 255) / 2;
        int g = (Color.green(primary) + 255) / 2;
        int b = (Color.blue(primary) + 255) / 2;
        return Color.rgb(r, g, b);
    }

    public static int getSurfaceColor(boolean dark) {
        return dark ? Color.rgb(24, 29, 39) : Color.rgb(255, 255, 255);
    }

    public static int getTextPrimary(boolean dark) {
        return dark ? Color.rgb(241, 245, 249) : Color.rgb(17, 24, 39);
    }

    public static int getTextMuted(boolean dark) {
        return dark ? Color.rgb(170, 181, 200) : Color.rgb(92, 102, 118);
    }

    public static int opacityToAlpha(int opacityPercent) {
        int clamped = Math.max(0, Math.min(100, opacityPercent));
        return Math.round(clamped * 255f / 100f);
    }

    public static PendingIntent createLaunchPendingIntent(Context context, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static String todayIsoKey() {
        Calendar cal = Calendar.getInstance();
        return String.format(
            Locale.US,
            "%04d-%02d-%02d",
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH) + 1,
            cal.get(Calendar.DAY_OF_MONTH)
        );
    }

    public static String formatMonthYear(Calendar cal) {
        return MONTHS_ID[cal.get(Calendar.MONTH)] + " " + cal.get(Calendar.YEAR);
    }

    public static String computeWeton(Calendar cal) {
        int dow = cal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;
        long utcMs = localDateUtcMidnightMs(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH)
        );
        long epochDay = Math.floorDiv(utcMs, 86_400_000L);
        int pasaranIdx = (int) (((epochDay + 3L) % 5L + 5L) % 5L);
        return DAYS_ID[dow] + " " + PASARAN[pasaranIdx];
    }

    public static String getWetonText(Context context, Calendar cal) {
        SharedPreferences sp = prefs(context);
        String syncedDay = sp.getString(KEY_WETON_SYNC_DAY, "");
        String saved = sp.getString(KEY_WETON_TEXT, "");
        if (todayIsoKey().equals(syncedDay) && saved != null && !saved.isEmpty()) {
            return saved;
        }
        return computeWeton(cal);
    }

    public static String getHijriText(Context context) {
        SharedPreferences sp = prefs(context);
        String saved = sp.getString(KEY_HIJRI_TEXT, "");
        String syncedDay = sp.getString(KEY_HIJRI_SYNC_DAY, "");
        if (saved != null && !saved.isEmpty() && todayIsoKey().equals(syncedDay)) {
            return saved;
        }
        return saved != null && !saved.isEmpty() ? saved : "Kalender Hijriah";
    }

    public static final class UpcomingItem {
        public final String title;
        public final String dateLabel;
        public final int daysRemaining;
        public final boolean isHoliday;

        public UpcomingItem(String title, String dateLabel, int daysRemaining, boolean isHoliday) {
            this.title = title;
            this.dateLabel = dateLabel;
            this.daysRemaining = daysRemaining;
            this.isHoliday = isHoliday;
        }
    }

    public static UpcomingItem resolveNearestUpcoming(Context context) {
        SharedPreferences sp = prefs(context);
        UpcomingItem holiday = buildUpcoming(
            sp.getString(KEY_NEXT_HOLIDAY_TITLE, ""),
            sp.getString(KEY_NEXT_HOLIDAY_DATE, ""),
            true
        );
        UpcomingItem event = buildUpcoming(
            sp.getString(KEY_NEXT_EVENT_TITLE, ""),
            sp.getString(KEY_NEXT_EVENT_DATE, ""),
            false
        );
        if (holiday != null && event != null) {
            return event.daysRemaining < holiday.daysRemaining ? event : holiday;
        }
        if (holiday != null) return holiday;
        if (event != null) return event;
        return new UpcomingItem("Buka Tanggalan untuk agenda", formatShortDate(Calendar.getInstance()), -1, false);
    }

    private static UpcomingItem buildUpcoming(String title, String dateStr, boolean isHoliday) {
        if (title == null || title.trim().isEmpty()) return null;
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return new UpcomingItem(title.trim(), "", -1, isHoliday);
        }
        String trimmedDate = dateStr.trim();
        Integer days = daysUntilIso(trimmedDate);
        if (days == null) {
            return new UpcomingItem(title.trim(), trimmedDate, -1, isHoliday);
        }
        if (days < 0) return null;
        return new UpcomingItem(title.trim(), formatIsoShort(trimmedDate), days, isHoliday);
    }

    private static Integer daysUntilIso(String isoDate) {
        Date parsed = parseIsoDate(isoDate);
        if (parsed == null) return null;
        Calendar target = Calendar.getInstance();
        target.setTime(parsed);
        long targetMs = localDateUtcMidnightMs(
            target.get(Calendar.YEAR),
            target.get(Calendar.MONTH),
            target.get(Calendar.DAY_OF_MONTH)
        );
        Calendar now = Calendar.getInstance();
        long todayMs = localDateUtcMidnightMs(
            now.get(Calendar.YEAR),
            now.get(Calendar.MONTH),
            now.get(Calendar.DAY_OF_MONTH)
        );
        return (int) Math.round((targetMs - todayMs) / 86_400_000.0);
    }

    private static Date parseIsoDate(String isoDate) {
        if (isoDate.length() < 10) return null;
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setLenient(false);
        try {
            return fmt.parse(isoDate.substring(0, 10));
        } catch (ParseException ignored) {
            return null;
        }
    }

    private static String formatIsoShort(String isoDate) {
        Date parsed = parseIsoDate(isoDate);
        if (parsed == null) return isoDate;
        Calendar cal = Calendar.getInstance();
        cal.setTime(parsed);
        return formatShortDate(cal);
    }

    private static String formatShortDate(Calendar cal) {
        return cal.get(Calendar.DAY_OF_MONTH)
            + " " + MONTHS_SHORT_ID[cal.get(Calendar.MONTH)]
            + " " + cal.get(Calendar.YEAR);
    }

    private static long localDateUtcMidnightMs(int year, int monthZeroBased, int day) {
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.set(year, monthZeroBased, day, 0, 0, 0);
        return utc.getTimeInMillis();
    }

    /** Refreshes Monthly Calendar, Countdown, and 1x1 Dynamic Icon widgets directly and safely. */
    public static void refreshAllWidgets(Context context) {
        Context app = context.getApplicationContext();
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(app);
            if (mgr == null) return;

            int[] monthlyIds = mgr.getAppWidgetIds(
                new ComponentName(app, MonthlyCalendarWidgetReceiver.class)
            );
            if (monthlyIds != null && monthlyIds.length > 0) {
                for (int id : monthlyIds) {
                    MonthlyCalendarWidgetReceiver.updateWidget(app, mgr, id);
                }
            }

            int[] countdownIds = mgr.getAppWidgetIds(
                new ComponentName(app, CountdownWidgetReceiver.class)
            );
            if (countdownIds != null && countdownIds.length > 0) {
                for (int id : countdownIds) {
                    CountdownWidgetReceiver.updateWidget(app, mgr, id);
                }
            }

            int[] iconIds = mgr.getAppWidgetIds(
                new ComponentName(app, DateIconWidgetReceiver.class)
            );
            if (iconIds != null && iconIds.length > 0) {
                for (int id : iconIds) {
                    DateIconWidgetReceiver.updateWidget(app, mgr, id);
                }
            }
        } catch (Exception ignored) {
            // Safe no-op if launcher widget service is temporarily unavailable.
        }
    }
}
