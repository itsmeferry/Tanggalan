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
import java.util.Calendar;
import java.util.Locale;

/**
 * TGL-066 / TGL-067: Official 3x1 Tanggalan Countdown widget.
 * Borderless rounded card with left date squircle (day / DOW / Hijri short),
 * kicker (LIBUR TERDEKAT · WETON), 1-line title, Weton + Hijri subtitle,
 * right solid H-X pill, off-UI-thread updates, and partiallyUpdateAppWidget() helper.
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

                Calendar now = Calendar.getInstance();
                WidgetPrefs.HijriDate todayHijri = WidgetPrefs.computeHijri(
                    now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH),
                    WidgetPrefs.getHijriOffset(app)
                );
                WidgetPrefs.UpcomingItem next = WidgetPrefs.resolveNearestUpcoming(app);
                String pillText = formatCountdownPill(next.daysRemaining);

                RemoteViews partial = new RemoteViews(app.getPackageName(), R.layout.widget_countdown);
                partial.setTextViewText(R.id.widget_countdown_day, String.valueOf(now.get(Calendar.DAY_OF_MONTH)));
                partial.setTextViewText(R.id.widget_countdown_dow, WidgetPrefs.formatDayShort(now));
                partial.setTextViewText(
                    R.id.widget_countdown_hijri_short,
                    (todayHijri.day + " " + todayHijri.monthShort()).toUpperCase(Locale.US)
                );
                partial.setTextViewText(R.id.widget_countdown_title, next.title);
                partial.setTextViewText(R.id.widget_countdown_pill_text, pillText);

                mgr.partiallyUpdateAppWidget(ids, partial);
            } catch (Exception ignored) {
                // Fallback to full refresh if launcher rejects partial update.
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
        int opacity = WidgetPrefs.getOpacity(context);
        float textScale = WidgetPrefs.getTextScaleFactor(context);
        TanggalanWidgetSpec.PaletteColors pal = WidgetPrefs.getPalette(context);

        int bgSurface = pal.bg(dark);
        int textPrimary = WidgetPrefs.getTextPrimary(dark);
        int textMuted = WidgetPrefs.getTextMuted(dark);
        int accentInk = pal.primaryInk(dark);

        int badgeBg = dark ? TanggalanWidgetSpec.withAlpha(pal.primaryInkDark, 82) : pal.primaryContainer;
        int badgeFg = dark ? TanggalanWidgetSpec.INK_DARK : pal.onPrimaryContainer;

        WidgetPrefs.HijriDate todayHijri = WidgetPrefs.computeHijri(
            now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH),
            WidgetPrefs.getHijriOffset(context)
        );
        String todayWeton = WidgetPrefs.getWetonText(context, now).toUpperCase(Locale.US);
        WidgetPrefs.UpcomingItem next = WidgetPrefs.resolveNearestUpcoming(context);

        String kickerPrefix = next.isHoliday
            ? "LIBUR TERDEKAT"
            : next.isCuti ? "CUTI BERSAMA" : "AGENDA TERDEKAT";
        String kicker = kickerPrefix + " · " + todayWeton;
        int kickerColor = next.isHoliday
            ? WidgetPrefs.getHolidayTextColor(dark)
            : next.isCuti ? WidgetPrefs.getCutiTextColor(dark) : accentInk;

        int pillColor = next.isHoliday
            ? TanggalanWidgetSpec.HOLIDAY_BADGE
            : next.isCuti ? TanggalanWidgetSpec.CUTI_BADGE : pal.primary;
        String pillText = formatCountdownPill(next.daysRemaining);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);

        // Borderless card surface with live opacity (no stroke, no runtime blur)
        views.setInt(R.id.widget_countdown_bg, "setColorFilter", bgSurface);
        views.setInt(R.id.widget_countdown_bg, "setImageAlpha", WidgetPrefs.opacityToAlpha(opacity));

        // Left date squircle (day / DOW / Hijri short)
        views.setInt(R.id.widget_countdown_badge_bg, "setColorFilter", badgeBg);
        views.setTextViewText(R.id.widget_countdown_day, String.valueOf(now.get(Calendar.DAY_OF_MONTH)));
        views.setTextColor(R.id.widget_countdown_day, badgeFg);
        views.setTextViewText(R.id.widget_countdown_dow, WidgetPrefs.formatDayShort(now));
        views.setTextColor(R.id.widget_countdown_dow, badgeFg);
        views.setTextViewText(
            R.id.widget_countdown_hijri_short,
            (todayHijri.day + " " + todayHijri.monthShort()).toUpperCase(Locale.US)
        );
        views.setTextColor(R.id.widget_countdown_hijri_short, badgeFg);

        // Center content stack
        views.setTextViewText(R.id.widget_countdown_eyebrow, kicker);
        views.setTextColor(R.id.widget_countdown_eyebrow, kickerColor);
        views.setTextViewTextSize(R.id.widget_countdown_eyebrow, TypedValue.COMPLEX_UNIT_SP, 8.8f * textScale);

        views.setTextViewText(R.id.widget_countdown_title, next.title);
        views.setTextColor(R.id.widget_countdown_title, textPrimary);
        views.setTextViewTextSize(R.id.widget_countdown_title, TypedValue.COMPLEX_UNIT_SP, 12.8f * textScale);

        String subtitle = (next.fullSubLabel != null && !next.fullSubLabel.isEmpty())
            ? next.fullSubLabel
            : todayWeton + " · " + todayHijri.formatFull();
        views.setTextViewText(R.id.widget_countdown_date, subtitle);
        views.setTextColor(R.id.widget_countdown_date, textMuted);
        views.setTextViewTextSize(R.id.widget_countdown_date, TypedValue.COMPLEX_UNIT_SP, 9.6f * textScale);

        // Right countdown pill
        views.setInt(R.id.widget_countdown_pill_bg, "setColorFilter", pillColor);
        views.setTextViewText(R.id.widget_countdown_pill_text, pillText);
        views.setTextColor(R.id.widget_countdown_pill_text, Color.WHITE);
        views.setTextViewTextSize(R.id.widget_countdown_pill_text, TypedValue.COMPLEX_UNIT_SP, 11f * textScale);

        String action = next.isoDate != null && !next.isoDate.isEmpty()
            ? WidgetPrefs.ACTION_OPEN_DATE
            : WidgetPrefs.ACTION_OPEN_TODAY;
        views.setOnClickPendingIntent(
            R.id.widget_countdown_root,
            WidgetPrefs.createActionPendingIntent(context, REQUEST_CODE_OPEN, action, next.isoDate)
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static String formatCountdownPill(int daysRemaining) {
        if (daysRemaining == 0) return "HARI INI";
        if (daysRemaining > 0) return "H-" + daysRemaining;
        return "BUKA";
    }
}
