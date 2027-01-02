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
import java.util.Locale;

/**
 * TGL-066 / TGL-067: Official 1x1 Tanggalan dynamic home screen widget.
 * Off-UI-thread Canvas renderer with LruCache, synced to active palette (00..13),
 * Light/Dark high-contrast colors, opacity, top capsule, bold date numeral,
 * compact Hijriah + Pasaran sublabel (e.g. "24 RJB · WAGE"), and bottom motif ▬ ● ●.
 */
public class DateIconWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN = 9003;
    private static final int BITMAP_SIZE_PX = 512; // <= 720px safe IPC size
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
                int[] ids = mgr.getAppWidgetIds(new ComponentName(app, DateIconWidgetReceiver.class));
                if (ids != null) {
                    for (int id : ids) {
                        updateWidgetSync(app, mgr, id);
                    }
                }
            } catch (Exception ignored) {
                // Safe no-op if launcher widget service is temporarily unavailable.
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
        int year = now.get(Calendar.YEAR);
        int month = now.get(Calendar.MONTH);
        int day = Math.max(1, Math.min(31, now.get(Calendar.DAY_OF_MONTH)));

        boolean dark = WidgetPrefs.isDark(context);
        int opacity = WidgetPrefs.getOpacity(context);
        int textScale = WidgetPrefs.getTextScalePercent(context);
        TanggalanWidgetSpec.PaletteColors pal = WidgetPrefs.getPalette(context);

        WidgetPrefs.HijriDate hd = WidgetPrefs.computeHijri(
            year, month, day, WidgetPrefs.getHijriOffset(context)
        );
        String pasaran = WidgetPrefs.computePasaran(year, month, day).toUpperCase(Locale.US);
        String subLabel = (hd.day + " " + hd.monthShort() + " · " + pasaran).toUpperCase(Locale.US);

        int dataHash = subLabel.hashCode();
        String cacheKey = "icon-" + TanggalanWidgetSpec.buildCacheKey(
            year, month, day, pal.code, dark,
            TanggalanWidgetSpec.CalendarSizeBucket.COMPACT_3X2,
            opacity, textScale, dataHash
        );

        Bitmap iconBitmap = TanggalanWidgetSpec.getCachedBitmap(cacheKey);
        if (iconBitmap == null) {
            iconBitmap = renderIconBitmap(
                day, subLabel, pal, dark, opacity, textScale / 100f
            );
            TanggalanWidgetSpec.putCachedBitmap(cacheKey, iconBitmap);
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_date_icon);
        views.setImageViewBitmap(R.id.widget_date_icon_img, iconBitmap);
        views.setContentDescription(
            R.id.widget_date_icon_img,
            "Tanggalan · " + day + " · " + subLabel
        );
        views.setOnClickPendingIntent(
            R.id.widget_date_icon_root,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_OPEN, WidgetPrefs.ACTION_OPEN_TODAY, WidgetPrefs.todayIsoKey()
            )
        );
        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static Bitmap renderIconBitmap(
        int day,
        String subLabel,
        TanggalanWidgetSpec.PaletteColors pal,
        boolean dark,
        int opacityPercent,
        float textScale
    ) {
        Bitmap bitmap = Bitmap.createBitmap(BITMAP_SIZE_PX, BITMAP_SIZE_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float scale = BITMAP_SIZE_PX / BASE_VIEWPORT;
        canvas.scale(scale, scale);

        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.FILL);

        // Borderless official squircle body (rx=280) with live opacity & Light/Dark surface
        int bgColor = TanggalanWidgetSpec.withAlpha(
            pal.bg(dark), WidgetPrefs.opacityToAlpha(opacityPercent)
        );
        paint.setColor(bgColor);
        RectF bodyRect = new RectF(28f, 28f, 996f, 996f);
        canvas.drawRoundRect(bodyRect, 280f, 280f, paint);

        // Top accent capsule (primaryContainer in light, translucent luminous primary in dark)
        int capColor = dark
            ? TanggalanWidgetSpec.withAlpha(pal.primaryInkDark, 96)
            : pal.primaryContainer;
        paint.setColor(capColor);
        RectF capRect = new RectF(220f, 152f, 804f, 240f);
        canvas.drawRoundRect(capRect, 44f, 44f, paint);

        // Centered bold date numeral (1..31)
        String numText = String.valueOf(day);
        Paint numPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        numPaint.setColor(pal.primaryInk(dark));
        numPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        numPaint.setTextAlign(Paint.Align.CENTER);
        float baseNumSize = day < 10 ? 390f : 348f;
        numPaint.setTextSize(baseNumSize * Math.min(1.06f, Math.max(0.9f, textScale)));
        Paint.FontMetrics fm = numPaint.getFontMetrics();
        float numCenterY = 478f - (fm.ascent + fm.descent) * 0.5f;
        canvas.drawText(numText, 512f, numCenterY, numPaint);

        // Compact Hijriah + Pasaran sublabel (e.g. "24 RJB · WAGE")
        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setColor(dark ? TanggalanWidgetSpec.MUTED_DARK : TanggalanWidgetSpec.MUTED_LIGHT);
        subPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        subPaint.setTextAlign(Paint.Align.CENTER);
        subPaint.setTextSize(72f * Math.min(1.06f, Math.max(0.9f, textScale)));
        subPaint.setLetterSpacing(0.03f);
        Paint.FontMetrics sfm = subPaint.getFontMetrics();
        float subCenterY = 708f - (sfm.ascent + sfm.descent) * 0.5f;
        canvas.drawText(subLabel, 512f, subCenterY, subPaint);

        // Bottom signature motif: pill + dot + dot (▬ ● ●), optically centered at x=512
        paint.setColor(dark ? pal.primaryInkDark : pal.dot1);
        RectF pillRect = new RectF(344f, 808f, 460f, 868f);
        canvas.drawRoundRect(pillRect, 30f, 30f, paint);

        paint.setColor(pal.dot2);
        canvas.drawCircle(528f, 838f, 30f, paint);

        paint.setColor(pal.dot3);
        canvas.drawCircle(632f, 838f, 30f, paint);

        return bitmap;
    }
}
