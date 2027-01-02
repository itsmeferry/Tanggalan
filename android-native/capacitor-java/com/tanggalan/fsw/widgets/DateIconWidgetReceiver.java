package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.widget.RemoteViews;
import com.tanggalan.fsw.R;
import java.util.Calendar;

/**
 * TGL-050: 1x1 fully dynamic launcher-style home screen widget.
 * Renders the exact official Tanggalan squircle logo (top capsule, today's
 * date numeral 1..31, and bottom motif ▬ ● ●) using Canvas + Paint synced
 * with all 14 global theme palettes via tanggalan_widget_prefs.
 */
public class DateIconWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN = 9003;
    private static final int BITMAP_SIZE_PX = 512;
    private static final float BASE_VIEWPORT = 1024f;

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
        if (appWidgetIds == null) return;
        for (int widgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, widgetId);
        }
    }

    public static void refreshAll(Context context) {
        Context app = context.getApplicationContext();
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(app);
            if (mgr == null) return;
            int[] ids = mgr.getAppWidgetIds(new ComponentName(app, DateIconWidgetReceiver.class));
            if (ids != null && ids.length > 0) {
                for (int id : ids) {
                    updateWidget(app, mgr, id);
                }
            }
        } catch (Exception ignored) {
            // Safe no-op if launcher widget service is unavailable.
        }
    }

    public static void updateWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        int day = Math.max(1, Math.min(31, Calendar.getInstance().get(Calendar.DAY_OF_MONTH)));
        int surface = WidgetPrefs.getIconSurfaceColor(context);
        int primary = WidgetPrefs.getIconPrimaryColor(context);
        int primaryContainer = WidgetPrefs.getIconPrimaryContainerColor(context);
        int dot1 = WidgetPrefs.getIconDot1Color(context);
        int dot2 = WidgetPrefs.getIconDot2Color(context);
        int dot3 = WidgetPrefs.getIconDot3Color(context);

        Bitmap iconBitmap = renderIconBitmap(
            day, surface, primary, primaryContainer, dot1, dot2, dot3
        );

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_date_icon);
        views.setImageViewBitmap(R.id.widget_date_icon_img, iconBitmap);
        views.setContentDescription(R.id.widget_date_icon_img, "Tanggalan · " + day);
        views.setOnClickPendingIntent(
            R.id.widget_date_icon_root,
            WidgetPrefs.createLaunchPendingIntent(context, REQUEST_CODE_OPEN)
        );
        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static Bitmap renderIconBitmap(
        int day,
        int surface,
        int primary,
        int primaryContainer,
        int dot1,
        int dot2,
        int dot3
    ) {
        Bitmap bitmap = Bitmap.createBitmap(BITMAP_SIZE_PX, BITMAP_SIZE_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float scale = BITMAP_SIZE_PX / BASE_VIEWPORT;
        canvas.scale(scale, scale);

        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.FILL);

        // Outer squircle body (matches official Tanggalan icon proportions, rx=280)
        paint.setColor(surface);
        RectF bodyRect = new RectF(32f, 32f, 992f, 992f);
        canvas.drawRoundRect(bodyRect, 280f, 280f, paint);

        // Top accent capsule
        paint.setColor(primaryContainer);
        RectF capRect = new RectF(210f, 178f, 814f, 294f);
        canvas.drawRoundRect(capRect, 58f, 58f, paint);

        // Centered bold date numeral (1..31)
        String text = String.valueOf(day);
        Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        textPaint.setColor(primary);
        textPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        textPaint.setTextAlign(Paint.Align.CENTER);
        textPaint.setTextSize(day < 10 ? 430f : 386f);
        Paint.FontMetrics fm = textPaint.getFontMetrics();
        float centerY = 534f - (fm.ascent + fm.descent) * 0.5f;
        canvas.drawText(text, 512f, centerY, textPaint);

        // Bottom signature motif: pill + dot + dot (▬ ● ●), optically centered at x=512
        paint.setColor(dot1);
        RectF pillRect = new RectF(330f, 756f, 444f, 822f);
        canvas.drawRoundRect(pillRect, 33f, 33f, paint);

        paint.setColor(dot2);
        canvas.drawCircle(526f, 789f, 33f, paint);

        paint.setColor(dot3);
        canvas.drawCircle(644f, 789f, 33f, paint);

        return bitmap;
    }
}
