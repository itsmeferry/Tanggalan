package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Color;
import android.widget.RemoteViews;
import com.tanggalan.fsw.R;

/**
 * Native Java AppWidgetProvider for Tanggalan Countdown widget (H-X to nearest
 * SKB 3 Menteri national holiday or event, home_screen|keyguard, resizable horizontal).
 */
public class CountdownWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN = 9002;

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int widgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, widgetId);
        }
    }

    public static void updateWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        boolean dark = WidgetPrefs.isDark(context);
        int opacity = WidgetPrefs.getOpacity(context);
        int primary = WidgetPrefs.getPrimaryColor(context);
        int accentInk = WidgetPrefs.getAccentInk(primary, dark);
        int surface = WidgetPrefs.getSurfaceColor(dark);
        int textPrimary = WidgetPrefs.getTextPrimary(dark);
        int textMuted = WidgetPrefs.getTextMuted(dark);

        WidgetPrefs.UpcomingItem next = WidgetPrefs.resolveNearestUpcoming(context);
        int badgeColor = next.isHoliday
            ? (dark ? Color.rgb(185, 28, 28) : Color.rgb(185, 28, 28))
            : primary;

        String badgeText;
        if (next.daysRemaining == 0) {
            badgeText = "HARI\nINI";
        } else if (next.daysRemaining > 0) {
            badgeText = "H-" + next.daysRemaining;
        } else {
            badgeText = "—";
        }

        String eyebrow = next.isHoliday ? "LIBUR NASIONAL" : "AGENDA TERDEKAT";
        int eyebrowColor = next.isHoliday
            ? (dark ? Color.rgb(252, 165, 165) : Color.rgb(185, 28, 28))
            : accentInk;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);

        // Borderless rounded 24dp card with dynamic Light/Dark surface & live opacity
        views.setInt(R.id.widget_countdown_bg, "setColorFilter", surface);
        views.setInt(R.id.widget_countdown_bg, "setImageAlpha", WidgetPrefs.opacityToAlpha(opacity));

        // H-X badge pill/squircle
        views.setInt(R.id.widget_countdown_badge_bg, "setColorFilter", badgeColor);
        views.setTextViewText(R.id.widget_countdown_badge_text, badgeText);
        views.setTextColor(R.id.widget_countdown_badge_text, Color.WHITE);

        views.setTextViewText(R.id.widget_countdown_eyebrow, eyebrow);
        views.setTextColor(R.id.widget_countdown_eyebrow, eyebrowColor);

        views.setTextViewText(R.id.widget_countdown_title, next.title);
        views.setTextColor(R.id.widget_countdown_title, textPrimary);

        views.setTextViewText(
            R.id.widget_countdown_date,
            next.dateLabel != null && !next.dateLabel.isEmpty() ? next.dateLabel : "Tanggalan"
        );
        views.setTextColor(R.id.widget_countdown_date, textMuted);

        views.setOnClickPendingIntent(
            R.id.widget_countdown_root,
            WidgetPrefs.createLaunchPendingIntent(context, REQUEST_CODE_OPEN)
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
