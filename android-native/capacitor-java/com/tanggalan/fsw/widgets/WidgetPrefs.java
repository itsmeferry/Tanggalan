package com.tanggalan.fsw.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import com.tanggalan.fsw.MainActivity;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Shared preference store, offline calendar/Hijriah/Weton helpers, background
 * executor, and debounced refresh coordinator for Tanggalan native RemoteViews widgets.
 * Synced live from WebView via TanggalanUpdate.setWidgetOpacity / syncWidgetData.
 */
public final class WidgetPrefs {
    public static final String PREFS_NAME = "tanggalan_widget_prefs";
    private static final String ICON_PREFS_NAME = "tanggalan_icon_prefs";

    public static final String KEY_MONTH_OPACITY = "month_widget_opacity";
    public static final String KEY_TEXT_SCALE = "widget_text_scale";
    public static final String KEY_THEME_PRIMARY = "theme_primary";
    public static final String KEY_NEXT_HOLIDAY_TITLE = "next_holiday_title";
    public static final String KEY_NEXT_HOLIDAY_DATE = "next_holiday_date";
    public static final String KEY_NEXT_HOLIDAY2_TITLE = "next_holiday2_title";
    public static final String KEY_NEXT_HOLIDAY2_DATE = "next_holiday2_date";
    public static final String KEY_NEXT_CUTI_TITLE = "next_cuti_title";
    public static final String KEY_NEXT_CUTI_DATE = "next_cuti_date";
    public static final String KEY_NEXT_EVENT_TITLE = "next_event_title";
    public static final String KEY_NEXT_EVENT_DATE = "next_event_date";
    public static final String KEY_NEXT_EVENT_TIME = "next_event_time";
    public static final String KEY_NEXT_EVENT_LOCATION = "next_event_location";
    public static final String KEY_ISLAMIC_NOTE_TEXT = "islamic_note_text";
    public static final String KEY_HIJRI_TEXT = "hijri_text";
    public static final String KEY_HIJRI_OFFSET = "hijri_offset";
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
    public static final String KEY_MONTH_HOLIDAYS_CSV = "month_holidays_csv";
    public static final String KEY_MONTH_CUTI_CSV = "month_cuti_csv";
    public static final String KEY_MONTH_EVENTS_CSV = "month_events_csv";
    public static final String KEY_MONTH_CSV_YM = "month_csv_ym";
    public static final String KEY_WEEK_START = "week_start";
    public static final String KEY_REGION = "region_code";
    public static final String KEY_SPLIT_FLIP = "split_widget_flip_30_70";

    public static final String EXTRA_WIDGET_ACTION = "tanggalan_action";
    public static final String EXTRA_WIDGET_DATE = "tanggalan_date";
    public static final String ACTION_OPEN_TODAY = "open_today";
    public static final String ACTION_OPEN_DATE = "open_date";
    public static final String ACTION_OPEN_EDITOR = "open_editor";
    public static final String ACTION_OPEN_EVENT = "open_event";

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
    private static final String[] DAYS_SHORT_ID = {
        "MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"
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
    private static final String[] PASARAN_SHORT = {
        "Leg", "Pah", "Pon", "Wag", "Klw"
    };
    private static final String[] HIJRI_MONTHS_ID = {
        "Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir",
        "Jumadil Awal", "Jumadil Akhir", "Rajab", "Syakban",
        "Ramadan", "Syawal", "Zulkaidah", "Zulhijah"
    };
    private static final String[] HIJRI_MONTHS_SHORT = {
        "Muh", "Saf", "RAw", "RAk",
        "JAw", "JAk", "Rjb", "Syb",
        "Ram", "Syw", "Zkd", "Zlh"
    };

    // Single off-UI-thread executor for zero-lag widget rendering
    private static final ExecutorService RENDER_EXECUTOR =
        Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "TanggalanWidgetRender");
            t.setPriority(Thread.MIN_PRIORITY + 1);
            t.setDaemon(true);
            return t;
        });
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static Runnable pendingDebouncedRefresh = null;

    private WidgetPrefs() {}

    public static void runAsync(Runnable task) {
        if (task == null) return;
        RENDER_EXECUTOR.execute(task);
    }

    public static SharedPreferences prefs(Context context) {
        return context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static int getOpacity(Context context) {
        int val = prefs(context).getInt(KEY_MONTH_OPACITY, DEFAULT_OPACITY);
        return Math.max(20, Math.min(100, val));
    }

    public static void setOpacity(Context context, int opacity) {
        int clamped = Math.max(20, Math.min(100, opacity));
        prefs(context).edit().putInt(KEY_MONTH_OPACITY, clamped).apply();
        scheduleRefreshAllWidgets(context);
    }

    /** Returns text scale percent: 90 (small), 100 (normal), 112 (large). */
    public static int getTextScalePercent(Context context) {
        String raw = prefs(context).getString(KEY_TEXT_SCALE, "normal");
        if ("small".equalsIgnoreCase(raw) || "kecil".equalsIgnoreCase(raw)) return 90;
        if ("large".equalsIgnoreCase(raw) || "besar".equalsIgnoreCase(raw)) return 112;
        return 100;
    }

    public static float getTextScaleFactor(Context context) {
        return getTextScalePercent(context) / 100f;
    }

    public static boolean isWeekStartSunday(Context context) {
        String raw = prefs(context).getString(KEY_WEEK_START, "mon");
        return "sun".equalsIgnoreCase(raw);
    }

    public static String getRegion(Context context) {
        String raw = prefs(context).getString(KEY_REGION, "ID");
        if (raw == null || raw.trim().isEmpty()) return "ID";
        return raw.trim().toUpperCase(Locale.US);
    }

    public static boolean isSplitFlipped(Context context) {
        return prefs(context).getBoolean(KEY_SPLIT_FLIP, false);
    }

    public static void setSplitFlipped(Context context, boolean flipped) {
        prefs(context).edit().putBoolean(KEY_SPLIT_FLIP, flipped).apply();
        scheduleRefreshAllWidgets(context);
    }

    public static String getPaletteCode(Context context) {
        String code = prefs(context).getString(KEY_ICON_PALETTE_CODE, null);
        if (code == null || code.trim().isEmpty()) {
            try {
                SharedPreferences iconPrefs = context.getApplicationContext()
                    .getSharedPreferences(ICON_PREFS_NAME, Context.MODE_PRIVATE);
                code = iconPrefs.getString("selected_palette", "00");
            } catch (Exception ignored) {
                code = "00";
            }
        }
        return TanggalanWidgetSpec.paletteForCode(code).code;
    }

    public static TanggalanWidgetSpec.PaletteColors getPalette(Context context) {
        return TanggalanWidgetSpec.paletteForCode(getPaletteCode(context));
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
        saveSyncDataExtended(
            context, themePrimary, nextHolidayTitle, nextHolidayDate,
            null, null, nextEventTitle, nextEventDate, null, null,
            null, hijriText, wetonText, null, isDark, iconPaletteCode,
            iconSurface, iconPrimary, iconPrimaryContainer,
            iconDot1, iconDot2, iconDot3,
            null, null, null, null, null
        );
    }

    public static void saveSyncDataExtended(
        Context context,
        String themePrimary,
        String nextHolidayTitle,
        String nextHolidayDate,
        String nextCutiTitle,
        String nextCutiDate,
        String nextEventTitle,
        String nextEventDate,
        String nextEventTime,
        String nextEventLocation,
        String islamicNoteText,
        String hijriText,
        String wetonText,
        Integer hijriOffset,
        Boolean isDark,
        String iconPaletteCode,
        String iconSurface,
        String iconPrimary,
        String iconPrimaryContainer,
        String iconDot1,
        String iconDot2,
        String iconDot3,
        String monthHolidaysCsv,
        String monthCutiCsv,
        String monthEventsCsv,
        String weekStart,
        String textScale
    ) {
        String todayKey = todayIsoKey();
        String ymKey = currentYearMonthKey();
        SharedPreferences.Editor ed = prefs(context).edit();
        if (themePrimary != null && !themePrimary.trim().isEmpty()) {
            ed.putString(KEY_THEME_PRIMARY, themePrimary.trim());
        }
        if (nextHolidayTitle != null) ed.putString(KEY_NEXT_HOLIDAY_TITLE, nextHolidayTitle.trim());
        if (nextHolidayDate != null) ed.putString(KEY_NEXT_HOLIDAY_DATE, nextHolidayDate.trim());
        if (nextCutiTitle != null) ed.putString(KEY_NEXT_CUTI_TITLE, nextCutiTitle.trim());
        if (nextCutiDate != null) ed.putString(KEY_NEXT_CUTI_DATE, nextCutiDate.trim());
        if (nextEventTitle != null) ed.putString(KEY_NEXT_EVENT_TITLE, nextEventTitle.trim());
        if (nextEventDate != null) ed.putString(KEY_NEXT_EVENT_DATE, nextEventDate.trim());
        if (nextEventTime != null) ed.putString(KEY_NEXT_EVENT_TIME, nextEventTime.trim());
        if (nextEventLocation != null) ed.putString(KEY_NEXT_EVENT_LOCATION, nextEventLocation.trim());
        if (islamicNoteText != null) ed.putString(KEY_ISLAMIC_NOTE_TEXT, islamicNoteText.trim());
        if (hijriText != null && !hijriText.trim().isEmpty()) {
            ed.putString(KEY_HIJRI_TEXT, hijriText.trim());
            ed.putString(KEY_HIJRI_SYNC_DAY, todayKey);
        }
        if (wetonText != null && !wetonText.trim().isEmpty()) {
            ed.putString(KEY_WETON_TEXT, wetonText.trim());
            ed.putString(KEY_WETON_SYNC_DAY, todayKey);
        }
        if (hijriOffset != null) {
            ed.putInt(KEY_HIJRI_OFFSET, hijriOffset);
        }
        if (isDark != null) {
            ed.putBoolean(KEY_IS_DARK, isDark);
            ed.putBoolean(KEY_HAS_DARK_PREF, true);
        }
        if (iconPaletteCode != null && !iconPaletteCode.trim().isEmpty()) {
            ed.putString(KEY_ICON_PALETTE_CODE, iconPaletteCode.trim());
        }
        if (iconSurface != null && !iconSurface.trim().isEmpty()) ed.putString(KEY_ICON_SURFACE, iconSurface.trim());
        if (iconPrimary != null && !iconPrimary.trim().isEmpty()) ed.putString(KEY_ICON_PRIMARY, iconPrimary.trim());
        if (iconPrimaryContainer != null && !iconPrimaryContainer.trim().isEmpty()) {
            ed.putString(KEY_ICON_PRIMARY_CONTAINER, iconPrimaryContainer.trim());
        }
        if (iconDot1 != null && !iconDot1.trim().isEmpty()) ed.putString(KEY_ICON_DOT1, iconDot1.trim());
        if (iconDot2 != null && !iconDot2.trim().isEmpty()) ed.putString(KEY_ICON_DOT2, iconDot2.trim());
        if (iconDot3 != null && !iconDot3.trim().isEmpty()) ed.putString(KEY_ICON_DOT3, iconDot3.trim());
        if (monthHolidaysCsv != null) {
            ed.putString(KEY_MONTH_HOLIDAYS_CSV, monthHolidaysCsv);
            ed.putString(KEY_MONTH_CSV_YM, ymKey);
        }
        if (monthCutiCsv != null) {
            ed.putString(KEY_MONTH_CUTI_CSV, monthCutiCsv);
            ed.putString(KEY_MONTH_CSV_YM, ymKey);
        }
        if (monthEventsCsv != null) {
            ed.putString(KEY_MONTH_EVENTS_CSV, monthEventsCsv);
            ed.putString(KEY_MONTH_CSV_YM, ymKey);
        }
        if (weekStart != null && !weekStart.trim().isEmpty()) {
            ed.putString(KEY_WEEK_START, weekStart.trim());
        }
        if (textScale != null && !textScale.trim().isEmpty()) {
            ed.putString(KEY_TEXT_SCALE, textScale.trim());
        }
        ed.apply();
        scheduleRefreshAllWidgets(context);
    }

    /** Optional Sesi #19 extended sync for 3x1 National Holiday footer & region code. */
    public static void saveFollowingHoliday(
        Context context,
        String followingHolidayTitle,
        String followingHolidayDate,
        String region
    ) {
        SharedPreferences.Editor ed = prefs(context).edit();
        if (followingHolidayTitle != null) {
            ed.putString(KEY_NEXT_HOLIDAY2_TITLE, followingHolidayTitle.trim());
        }
        if (followingHolidayDate != null) {
            ed.putString(KEY_NEXT_HOLIDAY2_DATE, followingHolidayDate.trim());
        }
        if (region != null && !region.trim().isEmpty()) {
            ed.putString(KEY_REGION, region.trim().toUpperCase(Locale.US));
        }
        ed.apply();
        scheduleRefreshAllWidgets(context);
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
        return getPalette(context).primary;
    }

    public static int getAccentInk(int primary, boolean dark) {
        if (!dark) return primary;
        int r = (Color.red(primary) + 255) / 2;
        int g = (Color.green(primary) + 255) / 2;
        int b = (Color.blue(primary) + 255) / 2;
        return Color.rgb(r, g, b);
    }

    public static int getSurfaceColor(boolean dark) {
        return dark ? 0xFF121E22 : 0xFFEEF8F8;
    }

    public static int getTextPrimary(boolean dark) {
        return dark ? TanggalanWidgetSpec.INK_DARK : TanggalanWidgetSpec.INK_LIGHT;
    }

    public static int getTextMuted(boolean dark) {
        return dark ? TanggalanWidgetSpec.MUTED_DARK : TanggalanWidgetSpec.MUTED_LIGHT;
    }

    public static int getHolidayTextColor(boolean dark) {
        return dark ? TanggalanWidgetSpec.HOLIDAY_DARK : TanggalanWidgetSpec.HOLIDAY_LIGHT;
    }

    public static int getCutiTextColor(boolean dark) {
        return dark ? TanggalanWidgetSpec.CUTI_DARK : TanggalanWidgetSpec.CUTI_LIGHT;
    }

    public static int opacityToAlpha(int opacityPercent) {
        int clamped = Math.max(20, Math.min(100, opacityPercent));
        return Math.round(clamped * 255f / 100f);
    }

    public static PendingIntent createLaunchPendingIntent(Context context, int requestCode) {
        return createActionPendingIntent(context, requestCode, ACTION_OPEN_TODAY, todayIsoKey());
    }

    public static PendingIntent createActionPendingIntent(
        Context context,
        int requestCode,
        String action,
        String isoDate
    ) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (action != null) intent.putExtra(EXTRA_WIDGET_ACTION, action);
        if (isoDate != null) intent.putExtra(EXTRA_WIDGET_DATE, isoDate);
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

    public static String currentYearMonthKey() {
        Calendar cal = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d", cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1);
    }

    public static String formatMonthOnly(Calendar cal) {
        return MONTHS_ID[cal.get(Calendar.MONTH)];
    }

    public static String formatMonthYear(Calendar cal) {
        return MONTHS_ID[cal.get(Calendar.MONTH)] + " " + cal.get(Calendar.YEAR);
    }

    public static String formatDayShort(Calendar cal) {
        int dow = cal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;
        return DAYS_SHORT_ID[Math.max(0, Math.min(6, dow))];
    }

    public static String formatDayShortCap(Calendar cal) {
        String s = formatDayShort(cal);
        return s.substring(0, 1) + s.substring(1).toLowerCase(Locale.US);
    }

    public static String formatMonthShort(Calendar cal) {
        return MONTHS_SHORT_ID[cal.get(Calendar.MONTH)].toUpperCase(Locale.US);
    }

    public static String formatMonthShortDate(Calendar cal) {
        return String.format(Locale.US, "%02d", cal.get(Calendar.DAY_OF_MONTH))
            + " " + MONTHS_SHORT_ID[cal.get(Calendar.MONTH)];
    }

    public static String formatShortDateDayMonth(Calendar cal) {
        return cal.get(Calendar.DAY_OF_MONTH) + " " + MONTHS_SHORT_ID[cal.get(Calendar.MONTH)];
    }

    public static String formatYearRegionLabel(Context context, Calendar cal) {
        return cal.get(Calendar.YEAR) + " · " + getRegion(context);
    }

    public static String computePasaran(int year, int monthZeroBased, int day) {
        long utcMs = localDateUtcMidnightMs(year, monthZeroBased, day);
        long epochDay = Math.floorDiv(utcMs, 86_400_000L);
        int pasaranIdx = (int) (((epochDay + 3L) % 5L + 5L) % 5L);
        return PASARAN[pasaranIdx];
    }

    public static String computePasaranShort(int year, int monthZeroBased, int day) {
        long utcMs = localDateUtcMidnightMs(year, monthZeroBased, day);
        long epochDay = Math.floorDiv(utcMs, 86_400_000L);
        int pasaranIdx = (int) (((epochDay + 3L) % 5L + 5L) % 5L);
        return PASARAN_SHORT[pasaranIdx];
    }

    public static String computeWeton(Calendar cal) {
        int dow = cal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;
        String pas = computePasaran(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH)
        );
        return DAYS_ID[Math.max(0, Math.min(6, dow))] + " " + pas;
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

    /** Compact offline Hijriah date (Kuwaiti tabular algorithm + optional user offset). */
    public static final class HijriDate {
        public final int year;
        public final int month; // 1..12
        public final int day;   // 1..30

        public HijriDate(int year, int month, int day) {
            this.year = year;
            this.month = Math.max(1, Math.min(12, month));
            this.day = Math.max(1, Math.min(30, day));
        }

        public String monthName() {
            return HIJRI_MONTHS_ID[month - 1];
        }

        public String monthShort() {
            return HIJRI_MONTHS_SHORT[month - 1];
        }

        public String formatFull() {
            return day + " " + monthName() + " " + year + " H";
        }

        public String formatCompact() {
            return day + " " + monthShort();
        }
    }

    public static HijriDate computeHijri(int year, int monthZeroBased, int day, int offsetDays) {
        Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        cal.clear();
        cal.set(year, monthZeroBased, day, 12, 0, 0);
        if (offsetDays != 0) cal.add(Calendar.DAY_OF_MONTH, offsetDays);
        int gy = cal.get(Calendar.YEAR);
        int gm = cal.get(Calendar.MONTH) + 1;
        int gd = cal.get(Calendar.DAY_OF_MONTH);

        int jd = gregorianToJd(gy, gm, gd);
        int l = jd - 1948440 + 10632;
        int n = (l - 1) / 10631;
        l = l - 10631 * n + 354;
        int j = ((10985 - l) / 5316) * ((50 * l) / 17719) + (l / 5670) * ((43 * l) / 15238);
        l = l - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29;
        int hm = (24 * l) / 709;
        int hd = l - (709 * hm) / 24;
        int hy = 30 * n + j - 30;
        return new HijriDate(hy, hm, hd);
    }

    private static int gregorianToJd(int y, int m, int d) {
        int a = (14 - m) / 12;
        int yr = y + 4800 - a;
        int mo = m + 12 * a - 3;
        return d + (153 * mo + 2) / 5 + 365 * yr + yr / 4 - yr / 100 + yr / 400 - 32045;
    }

    public static int getHijriOffset(Context context) {
        return prefs(context).getInt(KEY_HIJRI_OFFSET, 0);
    }

    public static String getHijriText(Context context, Calendar cal) {
        SharedPreferences sp = prefs(context);
        String saved = sp.getString(KEY_HIJRI_TEXT, "");
        String syncedDay = sp.getString(KEY_HIJRI_SYNC_DAY, "");
        if (saved != null && !saved.isEmpty() && todayIsoKey().equals(syncedDay)) {
            return saved;
        }
        return computeHijri(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH),
            getHijriOffset(context)
        ).formatFull();
    }

    public static String getHijriCompact(Context context, Calendar cal) {
        int offset = getHijriOffset(context);
        HijriDate hd = computeHijri(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH),
            offset
        );
        return hd.day + " " + hd.monthShort();
    }

    public static String getIslamicNoteText(Context context, Calendar cal) {
        String saved = prefs(context).getString(KEY_ISLAMIC_NOTE_TEXT, "");
        if (saved != null && !saved.trim().isEmpty()) {
            return saved.trim();
        }
        HijriDate hd = computeHijri(
            cal.get(Calendar.YEAR),
            cal.get(Calendar.MONTH),
            cal.get(Calendar.DAY_OF_MONTH),
            getHijriOffset(context)
        );
        int dow = cal.get(Calendar.DAY_OF_WEEK);
        if (hd.month == 9) return "Ramadan · Puasa Wajib";
        if (hd.day >= 13 && hd.day <= 15) return "Ayyamul Bidh · " + hd.day + " " + hd.monthName();
        if (dow == Calendar.MONDAY) return "Sunnah Puasa Senin";
        if (dow == Calendar.THURSDAY) return "Sunnah Puasa Kamis";
        return "Hari " + hd.day + " " + hd.monthName();
    }

    public static final class DayMarkers {
        public final Map<Integer, Boolean> holidays = new HashMap<>();
        public final Map<Integer, Boolean> cuti = new HashMap<>();
        public final Map<Integer, Boolean> events = new HashMap<>();

        public int dataHash() {
            return holidays.keySet().hashCode() * 31
                + cuti.keySet().hashCode() * 17
                + events.keySet().hashCode();
        }
    }

    /** Parses synced day CSV markers ("1,5,17") for the current month. */
    public static DayMarkers loadMonthMarkers(Context context, int year, int monthZeroBased) {
        DayMarkers out = new DayMarkers();
        SharedPreferences sp = prefs(context);
        String expectedYm = String.format(Locale.US, "%04d-%02d", year, monthZeroBased + 1);
        if (!expectedYm.equals(sp.getString(KEY_MONTH_CSV_YM, ""))) {
            return out;
        }
        parseDayCsv(sp.getString(KEY_MONTH_HOLIDAYS_CSV, ""), out.holidays);
        parseDayCsv(sp.getString(KEY_MONTH_CUTI_CSV, ""), out.cuti);
        parseDayCsv(sp.getString(KEY_MONTH_EVENTS_CSV, ""), out.events);
        return out;
    }

    private static void parseDayCsv(String csv, Map<Integer, Boolean> target) {
        if (csv == null || csv.trim().isEmpty()) return;
        String[] parts = csv.split(",");
        for (String part : parts) {
            try {
                int d = Integer.parseInt(part.trim());
                if (d >= 1 && d <= 31) target.put(d, Boolean.TRUE);
            } catch (NumberFormatException ignored) {
                // Skip invalid entry.
            }
        }
    }

    public static final class UpcomingItem {
        public final String title;
        public final String isoDate;
        public final String dateLabel;
        public final String fullSubLabel;
        public final String dayBadge;
        public final int daysRemaining;
        public final boolean isHoliday;
        public final boolean isCuti;

        public UpcomingItem(
            String title,
            String isoDate,
            String dateLabel,
            String fullSubLabel,
            String dayBadge,
            int daysRemaining,
            boolean isHoliday,
            boolean isCuti
        ) {
            this.title = title;
            this.isoDate = isoDate;
            this.dateLabel = dateLabel;
            this.fullSubLabel = fullSubLabel;
            this.dayBadge = dayBadge;
            this.daysRemaining = daysRemaining;
            this.isHoliday = isHoliday;
            this.isCuti = isCuti;
        }
    }

    // Cross-month offline fallback matching src/data/holidays.ts (ID SKB 3 Menteri 2027)
    private static final String[][] ID_NATIONAL_HOLIDAYS_2027 = {
        {"2027-01-01", "Tahun Baru Masehi"},
        {"2027-01-05", "Isra Mikraj Nabi Muhammad SAW"},
        {"2027-02-06", "Imlek 2578"},
        {"2027-03-08", "Hari Suci Nyepi"},
        {"2027-03-10", "Idul Fitri 1448 H"},
        {"2027-03-11", "Idul Fitri 1448 H"},
        {"2027-03-26", "Wafat Yesus Kristus"},
        {"2027-03-28", "Paskah"},
        {"2027-05-01", "Hari Buruh Internasional"},
        {"2027-05-06", "Kenaikan Yesus Kristus"},
        {"2027-05-17", "Idul Adha 1448 H"},
        {"2027-05-20", "Hari Raya Waisak"},
        {"2027-06-01", "Hari Lahir Pancasila"},
        {"2027-06-06", "Tahun Baru Islam 1449 H"},
        {"2027-08-15", "Maulid Nabi Muhammad SAW"},
        {"2027-08-17", "Hari Kemerdekaan RI"},
        {"2027-12-25", "Hari Raya Natal"},
        {"2027-12-26", "Isra Mikraj 1449 H"},
    };

    public static UpcomingItem resolveNextHoliday(Context context) {
        SharedPreferences sp = prefs(context);
        UpcomingItem synced = buildUpcoming(
            context,
            sp.getString(KEY_NEXT_HOLIDAY_TITLE, ""),
            sp.getString(KEY_NEXT_HOLIDAY_DATE, ""),
            true,
            false
        );
        if (synced != null && synced.title != null && !synced.title.isEmpty()) {
            return synced;
        }
        String today = todayIsoKey();
        for (String[] entry : ID_NATIONAL_HOLIDAYS_2027) {
            if (entry[0].compareTo(today) >= 0) {
                return buildUpcoming(context, entry[1], entry[0], true, false);
            }
        }
        return null;
    }

    public static UpcomingItem resolveFollowingHoliday(Context context) {
        SharedPreferences sp = prefs(context);
        UpcomingItem primary = resolveNextHoliday(context);
        String afterDate = (primary != null && primary.isoDate != null && !primary.isoDate.isEmpty())
            ? primary.isoDate
            : todayIsoKey();

        UpcomingItem synced = buildUpcoming(
            context,
            sp.getString(KEY_NEXT_HOLIDAY2_TITLE, ""),
            sp.getString(KEY_NEXT_HOLIDAY2_DATE, ""),
            true,
            false
        );
        if (synced != null && synced.title != null && !synced.title.isEmpty()
            && (primary == null || !synced.isoDate.equals(primary.isoDate))) {
            return synced;
        }

        // Always fall back across months (e.g. Jan -> Feb Imlek 2578) instead of generic calendar text
        for (String[] entry : ID_NATIONAL_HOLIDAYS_2027) {
            if (entry[0].compareTo(afterDate) > 0) {
                if (primary != null && entry[1].equalsIgnoreCase(primary.title)) continue;
                return buildUpcoming(context, entry[1], entry[0], true, false);
            }
        }
        return null;
    }

    public static UpcomingItem resolveNextCuti(Context context) {
        SharedPreferences sp = prefs(context);
        return buildUpcoming(
            context,
            sp.getString(KEY_NEXT_CUTI_TITLE, ""),
            sp.getString(KEY_NEXT_CUTI_DATE, ""),
            false,
            true
        );
    }

    public static UpcomingItem resolveNextEvent(Context context) {
        SharedPreferences sp = prefs(context);
        return buildUpcoming(
            context,
            sp.getString(KEY_NEXT_EVENT_TITLE, ""),
            sp.getString(KEY_NEXT_EVENT_DATE, ""),
            false,
            false
        );
    }

    public static String getNextEventTime(Context context) {
        return prefs(context).getString(KEY_NEXT_EVENT_TIME, "").trim();
    }

    public static String getNextEventLocation(Context context) {
        return prefs(context).getString(KEY_NEXT_EVENT_LOCATION, "").trim();
    }

    public static UpcomingItem resolveNearestUpcoming(Context context) {
        UpcomingItem holiday = resolveNextHoliday(context);
        UpcomingItem cuti = resolveNextCuti(context);
        UpcomingItem event = resolveNextEvent(context);
        UpcomingItem best = null;
        if (holiday != null) best = holiday;
        if (cuti != null && (best == null || cuti.daysRemaining < best.daysRemaining)) best = cuti;
        if (event != null && (best == null || event.daysRemaining < best.daysRemaining)) best = event;
        if (best != null) return best;
        Calendar now = Calendar.getInstance();
        String weton = getWetonText(context, now);
        String hijri = getHijriText(context, now);
        return new UpcomingItem(
            "Buka Tanggalan untuk agenda",
            todayIsoKey(),
            formatShortDate(now),
            weton + " · " + hijri,
            String.format(Locale.US, "%02d", now.get(Calendar.DAY_OF_MONTH)),
            -1,
            false,
            false
        );
    }

    private static UpcomingItem buildUpcoming(
        Context context,
        String title,
        String dateStr,
        boolean isHoliday,
        boolean isCuti
    ) {
        if (title == null || title.trim().isEmpty()) return null;
        String cleanTitle = title.trim();
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return new UpcomingItem(cleanTitle, "", "", "", "--", -1, isHoliday, isCuti);
        }
        String trimmedDate = dateStr.trim();
        Date parsed = parseIsoDate(trimmedDate);
        if (parsed == null) {
            return new UpcomingItem(cleanTitle, trimmedDate, trimmedDate, trimmedDate, "--", -1, isHoliday, isCuti);
        }
        Integer days = daysUntilIso(trimmedDate);
        if (days == null || days < 0) return null;

        Calendar target = Calendar.getInstance();
        target.setTime(parsed);
        String weton = computeWeton(target);
        String pasaran = computePasaran(
            target.get(Calendar.YEAR), target.get(Calendar.MONTH), target.get(Calendar.DAY_OF_MONTH)
        );
        HijriDate hd = computeHijri(
            target.get(Calendar.YEAR), target.get(Calendar.MONTH), target.get(Calendar.DAY_OF_MONTH),
            getHijriOffset(context)
        );
        String shortDay = formatShortDateDayMonth(target);
        String fullSub = weton + ", " + shortDay + " · " + hd.formatFull();
        String pillSub = (isHoliday ? "Libur" : isCuti ? "Cuti" : "Acara")
            + " · " + hd.day + " " + hd.monthName() + " · " + pasaran;
        String dayBadge = String.format(Locale.US, "%02d", target.get(Calendar.DAY_OF_MONTH));

        return new UpcomingItem(
            cleanTitle,
            trimmedDate,
            pillSub,
            fullSub,
            dayBadge,
            days,
            isHoliday,
            isCuti
        );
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

    /** Debounced (>= 250ms) off-UI-thread refresh to prevent bursts from lagging the launcher. */
    public static void scheduleRefreshAllWidgets(Context context) {
        final Context app = context.getApplicationContext();
        synchronized (WidgetPrefs.class) {
            if (pendingDebouncedRefresh != null) {
                MAIN_HANDLER.removeCallbacks(pendingDebouncedRefresh);
            }
            pendingDebouncedRefresh = () -> refreshAllWidgets(app);
            MAIN_HANDLER.postDelayed(pendingDebouncedRefresh, TanggalanWidgetSpec.UPDATE_DEBOUNCE_MS);
        }
    }

    /** Refreshes Monthly Calendar, Countdown, and 1x1 Dynamic Icon widgets off the UI thread. */
    public static void refreshAllWidgets(Context context) {
        final Context app = context.getApplicationContext();
        RENDER_EXECUTOR.execute(() -> refreshAllWidgetsNow(app));
    }

    private static void refreshAllWidgetsNow(Context app) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(app);
            if (mgr == null) return;

            int[] monthlyIds = mgr.getAppWidgetIds(
                new ComponentName(app, MonthlyCalendarWidgetReceiver.class)
            );
            if (monthlyIds != null && monthlyIds.length > 0) {
                for (int id : monthlyIds) {
                    MonthlyCalendarWidgetReceiver.updateWidgetSync(app, mgr, id);
                }
            }

            int[] countdownIds = mgr.getAppWidgetIds(
                new ComponentName(app, CountdownWidgetReceiver.class)
            );
            if (countdownIds != null && countdownIds.length > 0) {
                for (int id : countdownIds) {
                    CountdownWidgetReceiver.updateWidgetSync(app, mgr, id);
                }
            }

            int[] iconIds = mgr.getAppWidgetIds(
                new ComponentName(app, DateIconWidgetReceiver.class)
            );
            if (iconIds != null && iconIds.length > 0) {
                for (int id : iconIds) {
                    DateIconWidgetReceiver.updateWidgetSync(app, mgr, id);
                }
            }

            int[] splitIds = mgr.getAppWidgetIds(
                new ComponentName(app, SplitCalendarWidgetReceiver.class)
            );
            if (splitIds != null && splitIds.length > 0) {
                for (int id : splitIds) {
                    SplitCalendarWidgetReceiver.updateWidgetSync(app, mgr, id);
                }
            }
        } catch (Exception ignored) {
            // Safe no-op if launcher widget service is temporarily unavailable.
        }
    }
}
