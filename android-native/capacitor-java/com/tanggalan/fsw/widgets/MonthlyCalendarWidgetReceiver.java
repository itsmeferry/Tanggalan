package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import com.tanggalan.fsw.R;
import java.util.Calendar;

/**
 * Native Java AppWidgetProvider for Tanggalan Monthly Calendar summary widget
 * (home_screen|keyguard, resizable horizontal & vertical).
 */
public class MonthlyCalendarWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN = 9001;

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
        Calendar now = Calendar.getInstance();
        boolean dark = WidgetPrefs.isDark(context);
        int opacity = WidgetPrefs.getOpacity(context);
        int primary = WidgetPrefs.getPrimaryColor(context);
        int accentInk = WidgetPrefs.getAccentInk(primary, dark);
        int surface = WidgetPrefs.getSurfaceColor(dark);
        int textPrimary = WidgetPrefs.getTextPrimary(dark);
        int textMuted = WidgetPrefs.getTextMuted(dark);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_monthly_calendar);

        // Borderless rounded 24dp card tinted with dynamic Light/Dark surface & live opacity
        views.setInt(R.id.widget_monthly_bg, "setColorFilter", surface);
        views.setInt(R.id.widget_monthly_bg, "setImageAlpha", WidgetPrefs.opacityToAlpha(opacity));

        // Top accent motif badge (matches launcher icon header capsule)
        views.setInt(R.id.widget_monthly_date_bg, "setColorFilter", primary);
        views.setTextViewText(R.id.widget_monthly_day_num, String.valueOf(now.get(Calendar.DAY_OF_MONTH)));
        views.setTextColor(R.id.widget_monthly_day_num, Color.WHITE);

        views.setTextViewText(R.id.widget_monthly_month_year, WidgetPrefs.formatMonthYear(now));
        views.setTextColor(R.id.widget_monthly_month_year, accentInk);

        views.setTextViewText(R.id.widget_monthly_weton, WidgetPrefs.getWetonText(context, now));
        views.setTextColor(R.id.widget_monthly_weton, textPrimary);

        views.setTextViewText(R.id.widget_monthly_hijri, WidgetPrefs.getHijriText(context));
        views.setTextColor(R.id.widget_monthly_hijri, textMuted);

        WidgetPrefs.UpcomingItem next = WidgetPrefs.resolveNearestUpcoming(context);
        if (next != null && next.title != null && !next.title.isEmpty()) {
            views.setViewVisibility(R.id.widget_monthly_event_row, View.VISIBLE);
            int dotColor = next.isHoliday
                ? (dark ? Color.rgb(252, 165, 165) : Color.rgb(185, 28, 28))
                : primary;
            views.setInt(R.id.widget_monthly_event_dot, "setColorFilter", dotColor);
            String label = next.daysRemaining >= 0
                ? (next.daysRemaining == 0 ? "Hari ini · " + next.title : "H-" + next.daysRemaining + " · " + next.title)
                : next.title;
            views.setTextViewText(R.id.widget_monthly_event_text, label);
            views.setTextColor(R.id.widget_monthly_event_text, textPrimary);
        } else {
            views.setViewVisibility(R.id.widget_monthly_event_row, View.GONE);
        }

        // Open MainActivity on tap
        views.setOnClickPendingIntent(
            R.id.widget_monthly_root,
            WidgetPrefs.createLaunchPendingIntent(context, REQUEST_CODE_OPEN)
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
