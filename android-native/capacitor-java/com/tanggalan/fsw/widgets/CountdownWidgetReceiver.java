package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.util.TypedValue;
import android.widget.RemoteViews;
import com.tanggalan.fsw.R;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * TGL-081 / TGL-083: Official 3x1 Tanggalan National Holiday widget (~2.87:1).
 * - 100% SOLID background (alpha = 255, no transparency, no borders)
 * - Left solid red date badge (05 / JAN)
 * - Center kicker ("LIBUR NASIONAL · 27 RAJAB"), bold title, subtitle ("Selasa Pahing · 5 Jan 2027")
 * - Right soft-solid red-tinted pill ("H-3")
 * - Bottom tonal footer strip ("Berikutnya: Imlek 2578 (6 Feb)" · "2027 · ID")
 * - Off-UI-thread updates and partiallyUpdateAppWidget() helper preserved.
 */
public class CountdownWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN = 9002;

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            refreshAll(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null || appWidgetIds.length == 0) return;
        final Context app = context.getApplicationContext();
        final int[] ids = appWidgetIds.clone();
        WidgetPrefs.runAsync(() -> {
            AppWidgetManager mgr = AppWidgetManager.getInstance(app);
            if (mgr == null) return;
            for (int id : ids) {
                updateWidgetSync(app, mgr, id);
            }
        });
    }

    public static void refreshAll(Context context) {
        final Context app = context.getApplicationContext();
        WidgetPrefs.runAsync(() -> {
            try {
                AppWidgetManager mgr = AppWidgetManager.getInstance(app);
                if (mgr == null) return;
                int[] ids = mgr.getAppWidgetIds(new ComponentName(app, CountdownWidgetReceiver.class));
                if (ids != null) {
                    for (int id : ids) {
                        updateWidgetSync(app, mgr, id);
                    }
                }
            } catch (Exception ignored) {
                // Safe no-op if launcher widget service is unavailable.
            }
        });
    }

    /** Lightweight partial update for countdown text/day badge changes without full layout re-inflate. */
    public static void partialUpdateCountdownText(Context context) {
        final Context app = context.getApplicationContext();
        WidgetPrefs.runAsync(() -> {
            try {
                AppWidgetManager mgr = AppWidgetManager.getInstance(app);
                if (mgr == null) return;
                int[] ids = mgr.getAppWidgetIds(new ComponentName(app, CountdownWidgetReceiver.class));
                if (ids == null || ids.length == 0) return;

                WidgetPrefs.UpcomingItem next = resolveTargetHolidayOrFallback(app);
                Calendar targetCal = parseCalendarOrToday(next.isoDate);
                String pillText = formatCountdownPill(next.daysRemaining);

                RemoteViews partial = new RemoteViews(app.getPackageName(), R.layout.widget_countdown);
                partial.setTextViewText(R.id.widget_countdown_day, next.dayBadge);
                partial.setTextViewText(R.id.widget_countdown_dow, WidgetPrefs.formatMonthShort(targetCal));
                partial.setTextViewText(R.id.widget_countdown_title, next.title);
                partial.setTextViewText(R.id.widget_countdown_pill_text, pillText);

                mgr.partiallyUpdateAppWidget(ids, partial);
            } catch (Exception ignored) {
                refreshAll(app);
            }
        });
    }

    public static void updateWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        final Context app = context.getApplicationContext();
        WidgetPrefs.runAsync(() -> updateWidgetSync(app, appWidgetManager, appWidgetId));
    }

    static void updateWidgetSync(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        Calendar now = Calendar.getInstance();
        boolean dark = WidgetPrefs.isDark(context);
        float textScale = WidgetPrefs.getTextScaleFactor(context);
        TanggalanWidgetSpec.PaletteColors pal = WidgetPrefs.getPalette(context);

        int bgSurface = TanggalanWidgetSpec.forceOpaque(pal.bg(dark));
        int footSurface = TanggalanWidgetSpec.forceOpaque(pal.footBg(dark));
        int textPrimary = WidgetPrefs.getTextPrimary(dark);
        int textMuted = WidgetPrefs.getTextMuted(dark);
        int accentInk = pal.primaryInk(dark);

        WidgetPrefs.UpcomingItem next = resolveTargetHolidayOrFallback(context);
        Calendar targetCal = parseCalendarOrToday(next.isoDate);
        WidgetPrefs.HijriDate targetHijri = WidgetPrefs.computeHijri(
            targetCal.get(Calendar.YEAR),
            targetCal.get(Calendar.MONTH),
            targetCal.get(Calendar.DAY_OF_MONTH),
            WidgetPrefs.getHijriOffset(context)
        );
        String targetWeton = WidgetPrefs.computeWeton(targetCal);
        String shortTargetDate = WidgetPrefs.formatShortDateDayMonth(targetCal) + " " + targetCal.get(Calendar.YEAR);

        String kickerPrefix = next.isHoliday
            ? "LIBUR NASIONAL"
            : next.isCuti ? "CUTI BERSAMA" : "AGENDA TERDEKAT";
        String kicker = kickerPrefix + " · " + (targetHijri.day + " " + targetHijri.monthName()).toUpperCase(Locale.US);
        int kickerColor = next.isHoliday
            ? WidgetPrefs.getHolidayTextColor(dark)
            : next.isCuti ? WidgetPrefs.getCutiTextColor(dark) : accentInk;

        int badgeColor = next.isHoliday
            ? TanggalanWidgetSpec.HOLIDAY_BADGE
            : next.isCuti ? TanggalanWidgetSpec.CUTI_BADGE : pal.primary;

        int pillBgColor = next.isHoliday
            ? (dark ? TanggalanWidgetSpec.HOLIDAY_SOFT_DARK : TanggalanWidgetSpec.HOLIDAY_SOFT_LIGHT)
            : next.isCuti
                ? (dark ? TanggalanWidgetSpec.CUTI_SOFT_DARK : TanggalanWidgetSpec.CUTI_SOFT_LIGHT)
                : pal.badgeBg(dark);
        int pillFgColor = next.isHoliday
            ? WidgetPrefs.getHolidayTextColor(dark)
            : next.isCuti ? WidgetPrefs.getCutiTextColor(dark) : pal.primaryInk(dark);

        String pillText = formatCountdownPill(next.daysRemaining);

        // Following holiday footer line (cross-month via WidgetPrefs.resolveFollowingHoliday)
        WidgetPrefs.UpcomingItem following = WidgetPrefs.resolveFollowingHoliday(context);
        String footerLeft;
        if (following != null && following.title != null && !following.title.isEmpty()) {
            Calendar fCal = parseCalendarOrToday(following.isoDate);
            String fShort = WidgetPrefs.formatShortDateDayMonth(fCal);
            footerLeft = "Berikutnya: " + following.title + " (" + fShort + ")";
        } else {
            WidgetPrefs.UpcomingItem alt = next.isHoliday
                ? WidgetPrefs.resolveNextCuti(context)
                : WidgetPrefs.resolveNextHoliday(context);
            if (alt != null && alt.title != null && !alt.title.isEmpty() && !alt.title.equals(next.title)) {
                Calendar aCal = parseCalendarOrToday(alt.isoDate);
                footerLeft = "Berikutnya: " + alt.title + " (" + WidgetPrefs.formatShortDateDayMonth(aCal) + ")";
            } else {
                footerLeft = "Kalender " + WidgetPrefs.formatMonthYear(now) + " · " + WidgetPrefs.getWetonText(context, now);
            }
        }
        String footerRight = WidgetPrefs.formatYearRegionLabel(context, targetCal);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);

        // 100% SOLID backgrounds (alpha = 255, NO transparency, NO borders)
        views.setInt(R.id.widget_countdown_bg, "setColorFilter", bgSurface);
        views.setInt(R.id.widget_countdown_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);

        // Left solid red date badge (05 / JAN)
        views.setInt(R.id.widget_countdown_badge_bg, "setColorFilter", badgeColor);
        views.setInt(R.id.widget_countdown_badge_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextViewText(R.id.widget_countdown_day, next.dayBadge);
        views.setTextColor(R.id.widget_countdown_day, Color.WHITE);
        views.setTextViewText(R.id.widget_countdown_dow, WidgetPrefs.formatMonthShort(targetCal));
        views.setTextColor(R.id.widget_countdown_dow, Color.WHITE);

        // Center content stack
        views.setTextViewText(R.id.widget_countdown_eyebrow, kicker);
        views.setTextColor(R.id.widget_countdown_eyebrow, kickerColor);
        views.setTextViewTextSize(R.id.widget_countdown_eyebrow, TypedValue.COMPLEX_UNIT_SP, 8.2f * textScale);

        views.setTextViewText(R.id.widget_countdown_title, next.title);
        views.setTextColor(R.id.widget_countdown_title, textPrimary);
        views.setTextViewTextSize(R.id.widget_countdown_title, TypedValue.COMPLEX_UNIT_SP, 12.0f * textScale);

        String subtitle = targetWeton + " · " + shortTargetDate;
        views.setTextViewText(R.id.widget_countdown_date, subtitle);
        views.setTextColor(R.id.widget_countdown_date, textMuted);
        views.setTextViewTextSize(R.id.widget_countdown_date, TypedValue.COMPLEX_UNIT_SP, 8.6f * textScale);

        // Right soft-solid H-X pill
        views.setInt(R.id.widget_countdown_pill_bg, "setColorFilter", pillBgColor);
        views.setInt(R.id.widget_countdown_pill_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextViewText(R.id.widget_countdown_pill_text, pillText);
        views.setTextColor(R.id.widget_countdown_pill_text, pillFgColor);
        views.setTextViewTextSize(R.id.widget_countdown_pill_text, TypedValue.COMPLEX_UNIT_SP, 10.5f * textScale);

        // Bottom tonal footer strip
        views.setInt(R.id.widget_countdown_footer_bg, "setColorFilter", footSurface);
        views.setInt(R.id.widget_countdown_footer_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextViewText(R.id.widget_countdown_footer_left, footerLeft);
        views.setTextColor(R.id.widget_countdown_footer_left, textMuted);
        views.setTextViewTextSize(R.id.widget_countdown_footer_left, TypedValue.COMPLEX_UNIT_SP, 8.2f * textScale);
        views.setTextViewText(R.id.widget_countdown_footer_right, footerRight);
        views.setTextColor(R.id.widget_countdown_footer_right, accentInk);
        views.setTextViewTextSize(R.id.widget_countdown_footer_right, TypedValue.COMPLEX_UNIT_SP, 8.2f * textScale);

        String action = next.isoDate != null && !next.isoDate.isEmpty()
            ? WidgetPrefs.ACTION_OPEN_DATE
            : WidgetPrefs.ACTION_OPEN_TODAY;
        views.setOnClickPendingIntent(
            R.id.widget_countdown_root,
            WidgetPrefs.createActionPendingIntent(context, REQUEST_CODE_OPEN, action, next.isoDate)
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static WidgetPrefs.UpcomingItem resolveTargetHolidayOrFallback(Context context) {
        WidgetPrefs.UpcomingItem hol = WidgetPrefs.resolveNextHoliday(context);
        if (hol != null && hol.title != null && !hol.title.isEmpty()) {
            return hol;
        }
        return WidgetPrefs.resolveNearestUpcoming(context);
    }

    private static Calendar parseCalendarOrToday(String isoDate) {
        Calendar cal = Calendar.getInstance();
        if (isoDate == null || isoDate.length() < 10) return cal;
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setLenient(false);
        try {
            Date d = fmt.parse(isoDate.substring(0, 10));
            if (d != null) cal.setTime(d);
        } catch (ParseException ignored) {
            // Keep today
        }
        return cal;
    }

    private static String formatCountdownPill(int daysRemaining) {
        if (daysRemaining == 0) return "HARI INI";
        if (daysRemaining > 0) return "H-" + daysRemaining;
        return "BUKA";
    }
}
