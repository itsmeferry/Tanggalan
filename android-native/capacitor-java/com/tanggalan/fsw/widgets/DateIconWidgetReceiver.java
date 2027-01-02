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
 * TGL-081 / TGL-082: Official 1x1 Tanggalan dynamic home screen widget (Sesi #19 overhaul).
 * - 100% SOLID squircle body (alpha = 255, no transparency, no borders)
 * - No straight top accent band (fixes rounded-corner clipping)
 * - Top pill ("SAB · JAN"), hero display date numeral (~46% height, FontMetrics centered),
 *   sublabel ("24 RJB · WAGE"), and signature motif ▬ ● ● safely inside padding.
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
        int textScale = WidgetPrefs.getTextScalePercent(context);
        TanggalanWidgetSpec.PaletteColors pal = WidgetPrefs.getPalette(context);

        String topPill = (WidgetPrefs.formatDayShort(now) + " · " + WidgetPrefs.formatMonthShort(now))
            .toUpperCase(Locale.US);

        WidgetPrefs.HijriDate hd = WidgetPrefs.computeHijri(
            year, month, day, WidgetPrefs.getHijriOffset(context)
        );
        String pasaran = WidgetPrefs.computePasaran(year, month, day).toUpperCase(Locale.US);
        String subLabel = (hd.day + " " + hd.monthShort() + " · " + pasaran).toUpperCase(Locale.US);

        int dataHash = (topPill + "|" + subLabel).hashCode();
        String cacheKey = "icon-s19-" + TanggalanWidgetSpec.buildCacheKey(
            year, month, day, pal.code, dark,
            TanggalanWidgetSpec.CalendarSizeBucket.COMPACT_3X2,
            100, textScale, dataHash
        );

        Bitmap iconBitmap = TanggalanWidgetSpec.getCachedBitmap(cacheKey);
        if (iconBitmap == null) {
            iconBitmap = renderIconBitmap(
                day, topPill, subLabel, pal, dark, textScale / 100f
            );
            TanggalanWidgetSpec.putCachedBitmap(cacheKey, iconBitmap);
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_date_icon);
        views.setImageViewBitmap(R.id.widget_date_icon_img, iconBitmap);
        views.setContentDescription(
            R.id.widget_date_icon_img,
            "Tanggalan · " + topPill + " · " + day + " · " + subLabel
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
        String topPill,
        String subLabel,
        TanggalanWidgetSpec.PaletteColors pal,
        boolean dark,
        float textScale
    ) {
        Bitmap bitmap = Bitmap.createBitmap(BITMAP_SIZE_PX, BITMAP_SIZE_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float scale = BITMAP_SIZE_PX / BASE_VIEWPORT;
        canvas.scale(scale, scale);

        float safeScale = Math.min(1.06f, Math.max(0.90f, textScale));
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.FILL);

        // 100% SOLID squircle body (alpha = 255, NO border, NO straight top accent band)
        int bgColor = TanggalanWidgetSpec.forceOpaque(pal.bg(dark));
        paint.setColor(bgColor);
        RectF bodyRect = new RectF(20f, 20f, 1004f, 1004f);
        canvas.drawRoundRect(bodyRect, 240f, 240f, paint);

        // Top pill badge ("SAB · JAN") ~75% tile width, safely inside padding
        Paint pillTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillTextPaint.setColor(pal.primaryInk(dark));
        pillTextPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        pillTextPaint.setTextAlign(Paint.Align.CENTER);
        pillTextPaint.setTextSize(94f * safeScale);
        pillTextPaint.setLetterSpacing(0.05f);
        float pillTextW = pillTextPaint.measureText(topPill);
        float pillHalfW = Math.max(310f, Math.min(390f, pillTextW * 0.5f + 64f));
        RectF pillBgRect = new RectF(512f - pillHalfW, 102f, 512f + pillHalfW, 226f);
        paint.setColor(pal.badgeBg(dark));
        canvas.drawRoundRect(pillBgRect, 62f, 62f, paint);

        Paint.FontMetrics pfm = pillTextPaint.getFontMetrics();
        float pillCenterY = pillBgRect.centerY() - (pfm.ascent + pfm.descent) * 0.5f;
        canvas.drawText(topPill, 512f, pillCenterY, pillTextPaint);

        // Hero display date numeral (~46% height, optically centered via FontMetrics)
        String numText = String.valueOf(day);
        Paint numPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        numPaint.setColor(pal.primaryInk(dark));
        numPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        numPaint.setTextAlign(Paint.Align.CENTER);
        float heroSize = day < 10 ? 468f : 408f; // ~46% of 1024 viewport
        numPaint.setTextSize(heroSize * safeScale);
        Paint.FontMetrics fm = numPaint.getFontMetrics();
        float numCenterY = 500f - (fm.ascent + fm.descent) * 0.5f;
        canvas.drawText(numText, 512f, numCenterY, numPaint);

        // Compact Hijriah + Pasaran sublabel (e.g. "24 RJB · WAGE")
        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setColor(dark ? TanggalanWidgetSpec.MUTED_DARK : TanggalanWidgetSpec.MUTED_LIGHT);
        subPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        subPaint.setTextAlign(Paint.Align.CENTER);
        subPaint.setTextSize(84f * safeScale);
        subPaint.setLetterSpacing(0.03f);
        Paint.FontMetrics sfm = subPaint.getFontMetrics();
        float subCenterY = 768f - (sfm.ascent + sfm.descent) * 0.5f;
        canvas.drawText(subLabel, 512f, subCenterY, subPaint);

        // Bottom signature motif: pill + dot + dot (▬ ● ●), safely inside y=836f..890f
        paint.setColor(dark ? pal.primaryInkDark : pal.dot1);
        RectF motifPill = new RectF(362f, 836f, 474f, 890f);
        canvas.drawRoundRect(motifPill, 27f, 27f, paint);

        paint.setColor(pal.dot2);
        canvas.drawCircle(538f, 863f, 27f, paint);

        paint.setColor(pal.dot3);
        canvas.drawCircle(634f, 863f, 27f, paint);

        return bitmap;
    }
}
