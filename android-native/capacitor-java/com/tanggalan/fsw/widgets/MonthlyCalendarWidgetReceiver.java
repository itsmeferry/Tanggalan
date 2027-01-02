package com.tanggalan.fsw.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import com.tanggalan.fsw.R;
import java.util.Calendar;
import java.util.Locale;

/**
 * TGL-066 / TGL-067: Official Tanggalan Monthly Calendar widget.
 * Supports automatic responsive resizing (3x2 Compact <-> 4x3 Full <-> 4x4 Wide)
 * via onAppWidgetOptionsChanged(), off-UI-thread Canvas grid rendering (<= 720px)
 * with LruCache, uniform square-circle cells (13dp full / 10dp compact — NO mixed circles),
 * continuous elapsed-days timeline band (day 1 -> today), high-contrast Dark Mode,
 * Libur/Cuti pills (auto-hidden when empty), solid Event Terdekat pill, and tonal
 * Catatan Islam pill with green dot (full/wide).
 */
public class MonthlyCalendarWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN_TODAY = 9001;
    private static final int REQUEST_CODE_ADD_EVENT = 9011;
    private static final int REQUEST_CODE_OPEN_HOLIDAY = 9012;
    private static final int REQUEST_CODE_OPEN_EVENT = 9013;

    private static final String[] DOW_LABELS_MON = {"SEN", "SEL", "RAB", "KAM", "JUM", "SAB", "MIN"};
    private static final String[] DOW_LABELS_SUN = {"MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"};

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

    @Override
    public void onAppWidgetOptionsChanged(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle newOptions
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        final Context app = context.getApplicationContext();
        final Bundle opts = newOptions != null ? new Bundle(newOptions) : null;
        WidgetPrefs.runAsync(() -> updateWidgetWithOptions(app, appWidgetManager, appWidgetId, opts));
    }

    public static void refreshAll(Context context) {
        final Context app = context.getApplicationContext();
        WidgetPrefs.runAsync(() -> {
            try {
                AppWidgetManager mgr = AppWidgetManager.getInstance(app);
                if (mgr == null) return;
                int[] ids = mgr.getAppWidgetIds(new ComponentName(app, MonthlyCalendarWidgetReceiver.class));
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
        Bundle options = null;
        try {
            options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        } catch (Exception ignored) {
            options = null;
        }
        updateWidgetWithOptions(context, appWidgetManager, appWidgetId, options);
    }

    private static void updateWidgetWithOptions(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle options
    ) {
        TanggalanWidgetSpec.CalendarSizeBucket bucket = TanggalanWidgetSpec.resolveSizeBucket(options);
        boolean isCompact = bucket == TanggalanWidgetSpec.CalendarSizeBucket.COMPACT_3X2;

        Calendar now = Calendar.getInstance();
        int year = now.get(Calendar.YEAR);
        int month = now.get(Calendar.MONTH);
        int todayDay = now.get(Calendar.DAY_OF_MONTH);

        boolean dark = WidgetPrefs.isDark(context);
        int opacity = WidgetPrefs.getOpacity(context);
        int textScalePercent = WidgetPrefs.getTextScalePercent(context);
        float textScale = textScalePercent / 100f;
        boolean startSunday = WidgetPrefs.isWeekStartSunday(context);
        int hijriOffset = WidgetPrefs.getHijriOffset(context);
        TanggalanWidgetSpec.PaletteColors pal = WidgetPrefs.getPalette(context);
        WidgetPrefs.DayMarkers markers = WidgetPrefs.loadMonthMarkers(context, year, month);

        int layoutId = isCompact
            ? R.layout.widget_monthly_calendar_compact
            : R.layout.widget_monthly_calendar;
        RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);

        // 100% SOLID card tinted with active palette surface (alpha = 255, no borders, no blur)
        views.setInt(R.id.widget_monthly_bg, "setColorFilter", TanggalanWidgetSpec.forceOpaque(pal.bg(dark)));
        views.setInt(R.id.widget_monthly_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);

        // Header text (crisp native RemoteViews typography)
        String monthTitle = isCompact
            ? WidgetPrefs.formatMonthOnly(now)
            : WidgetPrefs.formatMonthYear(now);
        String weton = WidgetPrefs.getWetonText(context, now);
        String hijri = WidgetPrefs.getHijriText(context, now);

        views.setTextViewText(R.id.widget_month_title, monthTitle);
        views.setTextColor(R.id.widget_month_title, WidgetPrefs.getTextPrimary(dark));
        views.setTextViewTextSize(
            R.id.widget_month_title,
            TypedValue.COMPLEX_UNIT_SP,
            (isCompact ? 13.5f : 15f) * textScale
        );

        views.setTextViewText(R.id.widget_month_subtitle, weton + " · " + hijri);
        views.setTextColor(R.id.widget_month_subtitle, WidgetPrefs.getTextMuted(dark));
        views.setTextViewTextSize(
            R.id.widget_month_subtitle,
            TypedValue.COMPLEX_UNIT_SP,
            (isCompact ? 8.4f : 9.4f) * textScale
        );

        // Today pill ("2 Sab" in compact / "Hari ini" in full/wide) — 100% solid
        int todayPillBg = pal.badgeBg(dark);
        int todayPillFg = dark ? TanggalanWidgetSpec.INK_DARK : pal.onPrimaryContainer;
        views.setInt(R.id.widget_month_today_pill_bg, "setColorFilter", todayPillBg);
        views.setInt(R.id.widget_month_today_pill_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextViewText(
            R.id.widget_month_today_pill,
            isCompact ? (todayDay + " " + WidgetPrefs.formatDayShortCap(now)) : "Hari ini"
        );
        views.setTextColor(R.id.widget_month_today_pill, todayPillFg);

        // Quick Add (+) pill button -> opens Event Editor
        views.setInt(R.id.widget_month_add_bg, "setColorFilter", pal.primary);
        views.setInt(R.id.widget_month_add_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextColor(R.id.widget_month_add_text, Color.WHITE);
        views.setOnClickPendingIntent(
            R.id.widget_month_add_btn,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_ADD_EVENT, WidgetPrefs.ACTION_OPEN_EDITOR, WidgetPrefs.todayIsoKey()
            )
        );

        // Dynamic cell height ratio from real widget options (eliminates left/right fitCenter gaps)
        Calendar calForRows = Calendar.getInstance();
        calForRows.clear();
        calForRows.set(year, month, 1);
        int daysInCurMonth = calForRows.getActualMaximum(Calendar.DAY_OF_MONTH);
        int firstDowCur = calForRows.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;
        int leadCur = startSunday ? firstDowCur : (firstDowCur + 6) % 7;
        int estRows = Math.max(5, (int) Math.ceil((leadCur + daysInCurMonth) / 7.0));

        WidgetPrefs.UpcomingItem nextHolidayPreview = WidgetPrefs.resolveNextHoliday(context);
        WidgetPrefs.UpcomingItem nextCutiPreview = WidgetPrefs.resolveNextCuti(context);
        boolean willShowHol = nextHolidayPreview != null && nextHolidayPreview.title != null && !nextHolidayPreview.title.isEmpty();
        boolean willShowCuti = nextCutiPreview != null && nextCutiPreview.title != null && !nextCutiPreview.title.isEmpty();

        float cellHeightRatio = resolveCellHeightRatio(options, bucket, estRows, willShowHol, willShowCuti);
        int ratioKey = Math.round(cellHeightRatio * 100f);

        // Build or retrieve cached <= 720px Canvas grid bitmap (keyed by height ratio)
        int dataHash = markers.dataHash() * 31 + (startSunday ? 1 : 0) + hijriOffset * 7;
        String cacheKey = "month-r" + ratioKey + "-" + TanggalanWidgetSpec.buildCacheKey(
            year, month, todayDay, pal.code, dark, bucket, opacity, textScalePercent, dataHash
        );
        Bitmap gridBmp = TanggalanWidgetSpec.getCachedBitmap(cacheKey);
        if (gridBmp == null) {
            gridBmp = renderCalendarGridBitmap(
                year, month, todayDay, pal, dark, bucket,
                startSunday, hijriOffset, markers, textScale, cellHeightRatio
            );
            TanggalanWidgetSpec.putCachedBitmap(cacheKey, gridBmp);
        }
        views.setImageViewBitmap(R.id.widget_month_bitmap, gridBmp);

        // Libur Nasional pill
        WidgetPrefs.UpcomingItem nextHoliday = WidgetPrefs.resolveNextHoliday(context);
        if (nextHoliday != null && nextHoliday.title != null && !nextHoliday.title.isEmpty()) {
            views.setViewVisibility(R.id.widget_hol_row, View.VISIBLE);
            views.setInt(
                R.id.widget_hol_bg, "setColorFilter",
                dark ? TanggalanWidgetSpec.HOLIDAY_SOFT_DARK : TanggalanWidgetSpec.HOLIDAY_SOFT_LIGHT
            );
            views.setInt(R.id.widget_hol_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
            views.setTextViewText(R.id.widget_hol_badge, nextHoliday.dayBadge);
            views.setTextViewText(R.id.widget_hol_title, nextHoliday.title);
            views.setTextColor(R.id.widget_hol_title, WidgetPrefs.getTextPrimary(dark));
            views.setTextViewText(R.id.widget_hol_sub, nextHoliday.dateLabel);
            views.setTextColor(R.id.widget_hol_sub, WidgetPrefs.getHolidayTextColor(dark));
            views.setTextViewText(R.id.widget_hol_tag, formatTag(nextHoliday.daysRemaining));
            views.setTextColor(R.id.widget_hol_tag, WidgetPrefs.getHolidayTextColor(dark));
            views.setOnClickPendingIntent(
                R.id.widget_hol_row,
                WidgetPrefs.createActionPendingIntent(
                    context, REQUEST_CODE_OPEN_HOLIDAY, WidgetPrefs.ACTION_OPEN_DATE, nextHoliday.isoDate
                )
            );
        } else {
            views.setViewVisibility(R.id.widget_hol_row, View.GONE);
        }

        // Cuti Bersama pill (auto-hide when month/upcoming has none)
        WidgetPrefs.UpcomingItem nextCuti = WidgetPrefs.resolveNextCuti(context);
        boolean showCuti = nextCuti != null && nextCuti.title != null && !nextCuti.title.isEmpty();
        if (showCuti) {
            views.setViewVisibility(R.id.widget_cuti_row, View.VISIBLE);
            views.setInt(
                R.id.widget_cuti_bg, "setColorFilter",
                dark ? TanggalanWidgetSpec.CUTI_SOFT_DARK : TanggalanWidgetSpec.CUTI_SOFT_LIGHT
            );
            views.setInt(R.id.widget_cuti_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
            views.setTextViewText(R.id.widget_cuti_badge, nextCuti.dayBadge);
            views.setTextViewText(R.id.widget_cuti_title, nextCuti.title);
            views.setTextColor(R.id.widget_cuti_title, WidgetPrefs.getTextPrimary(dark));
            views.setTextViewText(R.id.widget_cuti_sub, nextCuti.dateLabel);
            views.setTextColor(R.id.widget_cuti_sub, WidgetPrefs.getCutiTextColor(dark));
            views.setTextViewText(R.id.widget_cuti_tag, formatTag(nextCuti.daysRemaining));
            views.setTextColor(R.id.widget_cuti_tag, WidgetPrefs.getCutiTextColor(dark));
        } else {
            views.setViewVisibility(R.id.widget_cuti_row, View.GONE);
        }

        // Bottom dual pills (Full 4x3 & Wide 4x4 ONLY)
        if (!isCompact) {
            WidgetPrefs.UpcomingItem nextEvent = WidgetPrefs.resolveNextEvent(context);
            String eventTime = WidgetPrefs.getNextEventTime(context);
            views.setInt(R.id.widget_event_pill_bg, "setColorFilter", pal.primary);
            views.setInt(R.id.widget_event_pill_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
            views.setTextColor(R.id.widget_event_kicker, pal.primaryContainer);
            if (nextEvent != null && nextEvent.title != null && !nextEvent.title.isEmpty()) {
                String kicker = nextEvent.daysRemaining == 0
                    ? "EVENT HARI INI"
                    : nextEvent.daysRemaining > 0
                        ? "EVENT · H-" + nextEvent.daysRemaining
                        : "EVENT TERDEKAT";
                if (!eventTime.isEmpty()) kicker = kicker + " · " + eventTime;
                views.setTextViewText(R.id.widget_event_kicker, kicker);
                views.setTextViewText(R.id.widget_event_title, nextEvent.title);
                views.setOnClickPendingIntent(
                    R.id.widget_event_pill,
                    WidgetPrefs.createActionPendingIntent(
                        context, REQUEST_CODE_OPEN_EVENT, WidgetPrefs.ACTION_OPEN_DATE, nextEvent.isoDate
                    )
                );
            } else {
                views.setTextViewText(R.id.widget_event_kicker, "EVENT TERDEKAT");
                views.setTextViewText(R.id.widget_event_title, "Tambah acara baru");
                views.setOnClickPendingIntent(
                    R.id.widget_event_pill,
                    WidgetPrefs.createActionPendingIntent(
                        context, REQUEST_CODE_ADD_EVENT, WidgetPrefs.ACTION_OPEN_EDITOR, WidgetPrefs.todayIsoKey()
                    )
                );
            }

            // 100% solid tonal Catatan Islam pill with green dot
            views.setInt(R.id.widget_note_pill_bg, "setColorFilter", pal.footBg(dark));
            views.setInt(R.id.widget_note_pill_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
            views.setTextColor(R.id.widget_note_kicker, pal.primaryInk(dark));
            views.setTextViewText(R.id.widget_note_title, WidgetPrefs.getIslamicNoteText(context, now));
            views.setTextColor(R.id.widget_note_title, WidgetPrefs.getTextPrimary(dark));
        }

        // Open app to today when tapping widget root/header/grid
        int rootId = isCompact ? R.id.widget_month_root : R.id.widget_monthly_root;
        views.setOnClickPendingIntent(
            rootId,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_OPEN_TODAY, WidgetPrefs.ACTION_OPEN_TODAY, WidgetPrefs.todayIsoKey()
            )
        );
        views.setOnClickPendingIntent(
            R.id.widget_month_today_pill_wrap,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_OPEN_TODAY, WidgetPrefs.ACTION_OPEN_TODAY, WidgetPrefs.todayIsoKey()
            )
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static String formatTag(int daysRemaining) {
        if (daysRemaining == 0) return "HARI INI";
        if (daysRemaining > 0) return "H-" + daysRemaining;
        return "";
    }

    /**
     * Renders the 7-column official calendar grid with:
     * - Uniform square-circle corners (13dp full / 10dp compact — NO mixed circles!)
     * - Continuous elapsed-days timeline band (day 1 -> today)
     * - High-contrast Light & Dark typography
     * - Hijri + Pasaran sublabel (compact & full) + motif ▬ ● ● dots (full/wide)
     */
    private static float resolveCellHeightRatio(
        Bundle options,
        TanggalanWidgetSpec.CalendarSizeBucket bucket,
        int rowCount,
        boolean showHoliday,
        boolean showCuti
    ) {
        final float fallback = 0.78f;
        if (options == null) return fallback;
        boolean isCompact = bucket == TanggalanWidgetSpec.CalendarSizeBucket.COMPACT_3X2;
        int minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int maxH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (minW <= 0 || maxH <= 0) return fallback;

        float gridW = Math.max(160f, minW - (isCompact ? 24f : 28f));
        float reservedH = isCompact ? 62f : 72f; // outer pad + header + grid margin + DOW row
        if (showHoliday) reservedH += isCompact ? 34f : 42f;
        if (showCuti) reservedH += isCompact ? 34f : 42f;
        if (!isCompact) reservedH += 44f; // bottom dual pills (Event + Catatan Islam)

        float availH = Math.max(88f, maxH - reservedH);
        float estCellW = gridW / 7f;
        float estCellH = availH / Math.max(5, rowCount);
        float ratio = estCellH / Math.max(1f, estCellW);
        return Math.max(0.66f, Math.min(0.92f, ratio));
    }

    private static Bitmap renderCalendarGridBitmap(
        int year,
        int monthZeroBased,
        int todayDay,
        TanggalanWidgetSpec.PaletteColors pal,
        boolean dark,
        TanggalanWidgetSpec.CalendarSizeBucket bucket,
        boolean startSunday,
        int hijriOffset,
        WidgetPrefs.DayMarkers markers,
        float textScale,
        float cellHeightRatio
    ) {
        boolean isCompact = bucket == TanggalanWidgetSpec.CalendarSizeBucket.COMPACT_3X2;
        boolean isWide = bucket == TanggalanWidgetSpec.CalendarSizeBucket.WIDE_4X4;

        final int widthPx = TanggalanWidgetSpec.MAX_BITMAP_WIDTH_PX; // <= 720px safe IPC
        final float padX = 2f;
        final float gap = isCompact ? 7f : 7f;
        final float dowHeaderH = isCompact ? 28f : 32f;
        final float cellW = (widthPx - padX * 2f - gap * 6f) / 7f;
        final float cellH = isWide
            ? Math.max(cellW * 0.66f, Math.min(cellW * 0.92f, cellW * cellHeightRatio))
            : cellW * cellHeightRatio;

        // Uniform square-circle corner radius scaled proportionally to bitmap pixels
        final float cornerRatio = isCompact
            ? (TanggalanWidgetSpec.CELL_CORNER_RADIUS_DP_COMPACT / 40f)
            : (TanggalanWidgetSpec.CELL_CORNER_RADIUS_DP_FULL / 44f);
        final float uniformCorner = Math.min(cellW, cellH) * Math.min(0.32f, cornerRatio);

        Calendar firstCal = Calendar.getInstance();
        firstCal.clear();
        firstCal.set(year, monthZeroBased, 1);
        int daysInMonth = firstCal.getActualMaximum(Calendar.DAY_OF_MONTH);
        int firstDowSun = firstCal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY; // 0=Sun..6=Sat
        int leadingBlanks = startSunday ? firstDowSun : (firstDowSun + 6) % 7;

        int totalCells = leadingBlanks + daysInMonth;
        int rowCount = Math.max(5, (int) Math.ceil(totalCells / 7.0));
        final int heightPx = Math.round(dowHeaderH + rowCount * cellH + (rowCount - 1) * gap + 6f);

        Bitmap bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        int solidCardBg = TanggalanWidgetSpec.forceOpaque(pal.bg(dark));
        canvas.drawColor(solidCardBg);

        Calendar prevCal = (Calendar) firstCal.clone();
        prevCal.add(Calendar.MONTH, -1);
        int prevYear = prevCal.get(Calendar.YEAR);
        int prevMonth = prevCal.get(Calendar.MONTH);
        int daysInPrevMonth = prevCal.getActualMaximum(Calendar.DAY_OF_MONTH);

        Calendar nextCal = (Calendar) firstCal.clone();
        nextCal.add(Calendar.MONTH, 1);
        int nextYear = nextCal.get(Calendar.YEAR);
        int nextMonth = nextCal.get(Calendar.MONTH);

        // Day-of-week header
        String[] dowLabels = startSunday ? DOW_LABELS_SUN : DOW_LABELS_MON;
        Paint dowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        dowPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        dowPaint.setTextAlign(Paint.Align.CENTER);
        dowPaint.setTextSize((isCompact ? 16f : 17.5f) * Math.min(1.06f, textScale));
        dowPaint.setLetterSpacing(0.05f);
        Paint.FontMetrics dowFm = dowPaint.getFontMetrics();
        float dowBaseline = dowHeaderH * 0.52f - (dowFm.ascent + dowFm.descent) * 0.5f;

        for (int c = 0; c < 7; c++) {
            boolean isSunday = startSunday ? (c == 0) : (c == 6);
            dowPaint.setColor(
                isSunday ? WidgetPrefs.getHolidayTextColor(dark) : WidgetPrefs.getTextMuted(dark)
            );
            float cx = padX + c * (cellW + gap) + cellW * 0.5f;
            canvas.drawText(dowLabels[c], cx, dowBaseline, dowPaint);
        }

        // Pre-pass: Draw continuous elapsed-days timeline band (day 1 -> today) per row
        // using uniform square-circle outer caps (NO mixed circles!).
        Paint bandPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        bandPaint.setStyle(Paint.Style.FILL);
        bandPaint.setColor(pal.timelineBand(dark));
        for (int r = 0; r < rowCount; r++) {
            int rowFirstCol = -1;
            int rowLastCol = -1;
            for (int c = 0; c < 7; c++) {
                int idx = r * 7 + c;
                int dayNum = idx - leadingBlanks + 1;
                if (dayNum >= 1 && dayNum <= todayDay && dayNum <= daysInMonth) {
                    if (rowFirstCol == -1) rowFirstCol = c;
                    rowLastCol = c;
                }
            }
            if (rowFirstCol != -1 && rowLastCol > rowFirstCol) {
                float left = padX + rowFirstCol * (cellW + gap);
                float right = padX + rowLastCol * (cellW + gap) + cellW;
                float top = dowHeaderH + r * (cellH + gap);
                float bottom = top + cellH;
                canvas.drawRoundRect(new RectF(left, top, right, bottom), uniformCorner, uniformCorner, bandPaint);
            }
        }

        // Cell paints
        Paint cellPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        cellPaint.setStyle(Paint.Style.FILL);

        Paint numPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        numPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        numPaint.setTextAlign(Paint.Align.CENTER);
        numPaint.setTextSize((isCompact ? 26f : 28.5f) * Math.min(1.08f, Math.max(0.9f, textScale)));

        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL));
        subPaint.setTextAlign(Paint.Align.CENTER);
        subPaint.setTextSize((isCompact ? 11.8f : 12.6f) * Math.min(1.06f, Math.max(0.9f, textScale)));

        Paint dotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        dotPaint.setStyle(Paint.Style.FILL);

        float outAlpha = dark
            ? TanggalanWidgetSpec.OUT_OF_MONTH_ALPHA_DARK
            : TanggalanWidgetSpec.OUT_OF_MONTH_ALPHA_LIGHT;

        for (int r = 0; r < rowCount; r++) {
            for (int c = 0; c < 7; c++) {
                int idx = r * 7 + c;
                int dayNum = idx - leadingBlanks + 1;
                boolean inMonth = dayNum >= 1 && dayNum <= daysInMonth;

                int cYear, cMonth, cDay;
                if (dayNum < 1) {
                    cYear = prevYear;
                    cMonth = prevMonth;
                    cDay = daysInPrevMonth + dayNum;
                } else if (dayNum > daysInMonth) {
                    cYear = nextYear;
                    cMonth = nextMonth;
                    cDay = dayNum - daysInMonth;
                } else {
                    cYear = year;
                    cMonth = monthZeroBased;
                    cDay = dayNum;
                }

                float left = padX + c * (cellW + gap);
                float top = dowHeaderH + r * (cellH + gap);
                RectF rect = new RectF(left, top, left + cellW, top + cellH);

                boolean isToday = inMonth && cDay == todayDay;
                boolean isStartCap = inMonth && cDay == 1 && todayDay >= 1;
                boolean isSunday = startSunday ? (c == 0) : (c == 6);
                boolean isHoliday = inMonth && markers.holidays.containsKey(cDay);
                boolean isCuti = inMonth && markers.cuti.containsKey(cDay);
                boolean hasEvent = inMonth && markers.events.containsKey(cDay);

                int outCellFill = TanggalanWidgetSpec.blendOpaque(pal.cellTint(dark), solidCardBg, 0.36f);
                // Cell fill (strictly uniform square-circle corner radius, 100% solid!)
                if (isToday) {
                    cellPaint.setColor(pal.primary);
                    canvas.drawRoundRect(rect, uniformCorner, uniformCorner, cellPaint);
                } else if (isStartCap) {
                    cellPaint.setColor(pal.timelineCap(dark));
                    canvas.drawRoundRect(rect, uniformCorner, uniformCorner, cellPaint);
                } else if (inMonth && cDay > todayDay) {
                    cellPaint.setColor(pal.cellTint(dark));
                    canvas.drawRoundRect(rect, uniformCorner, uniformCorner, cellPaint);
                } else if (!inMonth) {
                    cellPaint.setColor(outCellFill);
                    canvas.drawRoundRect(rect, uniformCorner, uniformCorner, cellPaint);
                }

                // Number color with high contrast in Dark Mode (100% solid blended)
                int numColor;
                if (isToday) {
                    numColor = Color.WHITE;
                } else if (isHoliday || isSunday) {
                    numColor = WidgetPrefs.getHolidayTextColor(dark);
                } else if (isCuti) {
                    numColor = WidgetPrefs.getCutiTextColor(dark);
                } else {
                    numColor = WidgetPrefs.getTextPrimary(dark);
                }
                if (!inMonth) {
                    numColor = TanggalanWidgetSpec.blendOpaque(numColor, outCellFill, outAlpha);
                }
                numPaint.setColor(numColor);

                // Sublabel (Hijri day + compact Pasaran)
                WidgetPrefs.HijriDate hd = WidgetPrefs.computeHijri(cYear, cMonth, cDay, hijriOffset);
                String pasShort = WidgetPrefs.computePasaranShort(cYear, cMonth, cDay);
                String cellSub = hd.day + "·" + pasShort;
                int subColor = isToday
                    ? TanggalanWidgetSpec.blendOpaque(Color.WHITE, pal.primary, 0.88f)
                    : WidgetPrefs.getTextMuted(dark);
                if (!inMonth) {
                    subColor = TanggalanWidgetSpec.blendOpaque(subColor, outCellFill, outAlpha);
                }
                subPaint.setColor(subColor);

                float cx = left + cellW * 0.5f;
                float numY = top + cellH * (isCompact ? 0.44f : 0.39f)
                    - (numPaint.ascent() + numPaint.descent()) * 0.5f;
                float subY = top + cellH * (isCompact ? 0.74f : 0.66f)
                    - (subPaint.ascent() + subPaint.descent()) * 0.5f;

                canvas.drawText(String.valueOf(cDay), cx, numY, numPaint);
                canvas.drawText(cellSub, cx, subY, subPaint);

                // Indicator dots ONLY in Full 4x3 / Wide 4x4 (omitted in Compact 3x2)
                if (!isCompact && inMonth && (isHoliday || isCuti || hasEvent || isToday)) {
                    float dotY = top + cellH * 0.855f;
                    if (isHoliday || isCuti || hasEvent) {
                        int count = (isHoliday ? 1 : 0) + (isCuti ? 1 : 0) + (hasEvent ? 1 : 0);
                        float totalW = count == 1 ? 16f : count == 2 ? 28f : 40f;
                        float dx = cx - totalW * 0.5f;
                        if (isHoliday) {
                            dotPaint.setColor(isToday ? Color.WHITE : TanggalanWidgetSpec.HOLIDAY_BADGE);
                            canvas.drawRoundRect(new RectF(dx, dotY - 3f, dx + 14f, dotY + 3f), 3f, 3f, dotPaint);
                            dx += 19f;
                        }
                        if (isCuti) {
                            dotPaint.setColor(isToday ? Color.WHITE : TanggalanWidgetSpec.CUTI_BADGE);
                            canvas.drawCircle(dx + 3f, dotY, 3.2f, dotPaint);
                            dx += 11f;
                        }
                        if (hasEvent) {
                            dotPaint.setColor(isToday ? Color.WHITE : pal.primaryInk(dark));
                            canvas.drawCircle(dx + 3f, dotY, 3.2f, dotPaint);
                        }
                    } else if (isToday) {
                        // Subtle signature motif ▬ ● ● inside today's squircle when no other dots (solid blend)
                        dotPaint.setColor(TanggalanWidgetSpec.blendOpaque(Color.WHITE, pal.primary, 0.84f));
                        canvas.drawRoundRect(new RectF(cx - 14f, dotY - 2.6f, cx - 2f, dotY + 2.6f), 2.6f, 2.6f, dotPaint);
                        canvas.drawCircle(cx + 4f, dotY, 2.6f, dotPaint);
                        canvas.drawCircle(cx + 12f, dotY, 2.6f, dotPaint);
                    }
                }
            }
        }

        return bitmap;
    }
}
