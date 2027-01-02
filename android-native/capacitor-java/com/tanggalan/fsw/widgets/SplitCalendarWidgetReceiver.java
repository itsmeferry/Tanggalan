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
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * TGL-081 / TGL-084: Official 4x2 Tanggalan Split 70:30 widget (2.12:1, 250x118dp min).
 * - 100% SOLID background (alpha = 255, NO transparency, NO borders)
 * - 70% column: Month title + Javanese/Hijri subtitle + Hari ini pill + quick "+" editor button
 *   + compact 5-row Canvas grid bitmap with solid timeline band and short "24·W" Pasaran labels
 * - 30% column: 4 stacked solid/tonal pills (Libur Nasional, Cuti Bersama auto-hidden when empty,
 *   Event Terdekat solid pal.primary, Catatan Islam solid tonal)
 * - Optional 30:70 flipped layout controlled by WidgetPrefs.isSplitFlipped(context).
 */
public class SplitCalendarWidgetReceiver extends AppWidgetProvider {
    private static final int REQUEST_CODE_OPEN_TODAY = 9041;
    private static final int REQUEST_CODE_ADD_EVENT = 9042;
    private static final int REQUEST_CODE_OPEN_HOLIDAY = 9043;
    private static final int REQUEST_CODE_OPEN_EVENT = 9044;

    private static final String[] DOW_LABELS_MON = {"S", "S", "R", "K", "J", "S", "M"};
    private static final String[] DOW_LABELS_SUN = {"M", "S", "S", "R", "K", "J", "S"};
    private static final String[] PASARAN_LETTER = {"L", "P", "N", "W", "K"};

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
        WidgetPrefs.runAsync(() -> updateWidgetSync(app, appWidgetManager, appWidgetId));
    }

    public static void refreshAll(Context context) {
        final Context app = context.getApplicationContext();
        WidgetPrefs.runAsync(() -> {
            try {
                AppWidgetManager mgr = AppWidgetManager.getInstance(app);
                if (mgr == null) return;
                int[] ids = mgr.getAppWidgetIds(new ComponentName(app, SplitCalendarWidgetReceiver.class));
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
        int todayDay = now.get(Calendar.DAY_OF_MONTH);

        boolean dark = WidgetPrefs.isDark(context);
        boolean flipped = WidgetPrefs.isSplitFlipped(context);
        int textScalePercent = WidgetPrefs.getTextScalePercent(context);
        float textScale = textScalePercent / 100f;
        boolean startSunday = WidgetPrefs.isWeekStartSunday(context);
        int hijriOffset = WidgetPrefs.getHijriOffset(context);
        TanggalanWidgetSpec.PaletteColors pal = WidgetPrefs.getPalette(context);
        WidgetPrefs.DayMarkers markers = WidgetPrefs.loadMonthMarkers(context, year, month);

        int layoutId = flipped
            ? R.layout.widget_split_calendar_flipped
            : R.layout.widget_split_calendar;
        RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);

        // 100% SOLID root background (alpha = 255, NO transparency, NO borders)
        views.setInt(R.id.widget_split_bg, "setColorFilter", TanggalanWidgetSpec.forceOpaque(pal.bg(dark)));
        views.setInt(R.id.widget_split_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);

        // Header
        String monthTitle = WidgetPrefs.formatMonthYear(now);
        String weton = WidgetPrefs.getWetonText(context, now);
        String hijri = WidgetPrefs.getHijriText(context, now);
        views.setTextViewText(R.id.split_month_title, monthTitle);
        views.setTextColor(R.id.split_month_title, WidgetPrefs.getTextPrimary(dark));
        views.setTextViewTextSize(R.id.split_month_title, TypedValue.COMPLEX_UNIT_SP, 12.5f * textScale);

        views.setTextViewText(R.id.split_month_sub, weton + " · " + hijri);
        views.setTextColor(R.id.split_month_sub, WidgetPrefs.getTextMuted(dark));

        // Hari ini pill (100% solid)
        views.setInt(R.id.split_btn_today_bg, "setColorFilter", pal.badgeBg(dark));
        views.setInt(R.id.split_btn_today_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextColor(R.id.split_btn_today, pal.primaryInk(dark));

        // Quick "+" add button (solid primary)
        views.setInt(R.id.split_btn_add_bg, "setColorFilter", pal.primary);
        views.setInt(R.id.split_btn_add_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextColor(R.id.split_btn_add_text, Color.WHITE);
        views.setOnClickPendingIntent(
            R.id.split_btn_add,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_ADD_EVENT, WidgetPrefs.ACTION_OPEN_EDITOR, WidgetPrefs.todayIsoKey()
            )
        );

        // Compute dynamic cell height ratio from real widget options to eliminate vertical whitespace
        Bundle options = null;
        try {
            options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        } catch (Exception ignored) {
            options = null;
        }
        float cellHeightRatio = resolveSplitCellHeightRatio(options);
        int ratioKey = Math.round(cellHeightRatio * 100f);

        // Render compact 5-row grid bitmap off-UI-thread (<= 720px, cached by height ratio)
        int dataHash = markers.dataHash() * 31 + (startSunday ? 1 : 0) + hijriOffset * 7;
        String cacheKey = "split5-r" + ratioKey + "-" + TanggalanWidgetSpec.buildCacheKey(
            year, month, todayDay, pal.code, dark,
            TanggalanWidgetSpec.CalendarSizeBucket.COMPACT_3X2,
            100, textScalePercent, dataHash
        );
        Bitmap gridBmp = TanggalanWidgetSpec.getCachedBitmap(cacheKey);
        if (gridBmp == null) {
            gridBmp = renderCompactSplitGridBitmap(
                year, month, todayDay, pal, dark, startSunday, hijriOffset, markers, textScale, cellHeightRatio
            );
            TanggalanWidgetSpec.putCachedBitmap(cacheKey, gridBmp);
        }
        views.setImageViewBitmap(R.id.split_grid_img, gridBmp);

        // Pill 1: Libur Nasional
        WidgetPrefs.UpcomingItem nextHoliday = WidgetPrefs.resolveNextHoliday(context);
        int holBg = dark ? TanggalanWidgetSpec.HOLIDAY_SOFT_DARK : TanggalanWidgetSpec.HOLIDAY_SOFT_LIGHT;
        views.setInt(R.id.split_hol_bg, "setColorFilter", holBg);
        views.setInt(R.id.split_hol_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        if (nextHoliday != null && nextHoliday.title != null && !nextHoliday.title.isEmpty()) {
            String kicker = nextHoliday.daysRemaining == 0
                ? "LIBUR · HARI INI"
                : nextHoliday.daysRemaining > 0
                    ? "LIBUR · H-" + nextHoliday.daysRemaining
                    : "LIBUR NASIONAL";
            Calendar hCal = parseCalendarOrNull(nextHoliday.isoDate);
            String titleLine = hCal != null
                ? shortTitle(nextHoliday.title, 12) + " · " + WidgetPrefs.formatMonthShortDate(hCal)
                : nextHoliday.title;
            views.setTextViewText(R.id.split_hol_kicker, kicker);
            views.setTextColor(R.id.split_hol_kicker, WidgetPrefs.getHolidayTextColor(dark));
            views.setTextViewText(R.id.split_hol_title, titleLine);
            views.setTextColor(R.id.split_hol_title, WidgetPrefs.getTextPrimary(dark));
            views.setOnClickPendingIntent(
                R.id.split_pill_holiday,
                WidgetPrefs.createActionPendingIntent(
                    context, REQUEST_CODE_OPEN_HOLIDAY, WidgetPrefs.ACTION_OPEN_DATE, nextHoliday.isoDate
                )
            );
        } else {
            views.setTextViewText(R.id.split_hol_kicker, "LIBUR NASIONAL");
            views.setTextColor(R.id.split_hol_kicker, WidgetPrefs.getHolidayTextColor(dark));
            views.setTextViewText(R.id.split_hol_title, "Belum ada");
            views.setTextColor(R.id.split_hol_title, WidgetPrefs.getTextMuted(dark));
        }

        // Pill 2: Cuti Bersama (auto-hide when empty)
        WidgetPrefs.UpcomingItem nextCuti = WidgetPrefs.resolveNextCuti(context);
        if (nextCuti != null && nextCuti.title != null && !nextCuti.title.isEmpty()) {
            views.setViewVisibility(R.id.split_pill_cuti, View.VISIBLE);
            int cutiBg = dark ? TanggalanWidgetSpec.CUTI_SOFT_DARK : TanggalanWidgetSpec.CUTI_SOFT_LIGHT;
            views.setInt(R.id.split_cuti_bg, "setColorFilter", cutiBg);
            views.setInt(R.id.split_cuti_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
            Calendar cCal = parseCalendarOrNull(nextCuti.isoDate);
            String titleLine = cCal != null
                ? shortTitle(nextCuti.title, 11) + " · " + WidgetPrefs.formatMonthShortDate(cCal)
                : nextCuti.title;
            views.setTextViewText(R.id.split_cuti_kicker, "CUTI BERSAMA");
            views.setTextColor(R.id.split_cuti_kicker, WidgetPrefs.getCutiTextColor(dark));
            views.setTextViewText(R.id.split_cuti_title, titleLine);
            views.setTextColor(R.id.split_cuti_title, WidgetPrefs.getTextPrimary(dark));
        } else {
            views.setViewVisibility(R.id.split_pill_cuti, View.GONE);
        }

        // Pill 3: Event Terdekat (solid pal.primary)
        WidgetPrefs.UpcomingItem nextEvent = WidgetPrefs.resolveNextEvent(context);
        views.setInt(R.id.split_event_bg, "setColorFilter", pal.primary);
        views.setInt(R.id.split_event_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextColor(R.id.split_event_kicker, pal.primaryContainer);
        views.setTextColor(R.id.split_event_title, Color.WHITE);
        if (nextEvent != null && nextEvent.title != null && !nextEvent.title.isEmpty()) {
            String kicker = nextEvent.daysRemaining == 0
                ? "EVENT · HARI INI"
                : nextEvent.daysRemaining > 0
                    ? "EVENT · H-" + nextEvent.daysRemaining
                    : "EVENT TERDEKAT";
            views.setTextViewText(R.id.split_event_kicker, kicker);
            views.setTextViewText(R.id.split_event_title, nextEvent.title);
            views.setOnClickPendingIntent(
                R.id.split_pill_event,
                WidgetPrefs.createActionPendingIntent(
                    context, REQUEST_CODE_OPEN_EVENT, WidgetPrefs.ACTION_OPEN_DATE, nextEvent.isoDate
                )
            );
        } else {
            views.setTextViewText(R.id.split_event_kicker, "EVENT TERDEKAT");
            views.setTextViewText(R.id.split_event_title, "Tambah agenda");
            views.setOnClickPendingIntent(
                R.id.split_pill_event,
                WidgetPrefs.createActionPendingIntent(
                    context, REQUEST_CODE_ADD_EVENT, WidgetPrefs.ACTION_OPEN_EDITOR, WidgetPrefs.todayIsoKey()
                )
            );
        }

        // Pill 4: Catatan Islam (100% solid tonal)
        views.setInt(R.id.split_note_bg, "setColorFilter", pal.footBg(dark));
        views.setInt(R.id.split_note_bg, "setImageAlpha", TanggalanWidgetSpec.SURFACE_ALPHA);
        views.setTextViewText(R.id.split_note_kicker, "ISLAM");
        views.setTextColor(R.id.split_note_kicker, pal.primaryInk(dark));
        views.setTextViewText(R.id.split_note_title, WidgetPrefs.getIslamicNoteText(context, now));
        views.setTextColor(R.id.split_note_title, WidgetPrefs.getTextPrimary(dark));

        // Open app to today when tapping root or Hari ini pill
        views.setOnClickPendingIntent(
            R.id.widget_split_root,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_OPEN_TODAY, WidgetPrefs.ACTION_OPEN_TODAY, WidgetPrefs.todayIsoKey()
            )
        );
        views.setOnClickPendingIntent(
            R.id.split_btn_today_wrap,
            WidgetPrefs.createActionPendingIntent(
                context, REQUEST_CODE_OPEN_TODAY, WidgetPrefs.ACTION_OPEN_TODAY, WidgetPrefs.todayIsoKey()
            )
        );

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    /**
     * Renders a compact 5-row (or 6-row fallback when 31st spills onto row 6) calendar grid
     * with 100% solid fills, continuous elapsed-days timeline band, square-circle corners,
     * and short "24·W" single-letter Pasaran sublabels.
     */
    private static float resolveSplitCellHeightRatio(Bundle options) {
        final float fallback = 0.78f;
        if (options == null) return fallback;
        int minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int maxH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (minW <= 0 || maxH <= 0) return fallback;
        // Left column is 70% of (minW - 24dp outer/pad), minus 7dp gap to pill column
        float gridW = Math.max(120f, (minW - 24f) * 0.70f - 7f);
        // Available height = maxH minus outer padding (20dp), header (28dp), top gap (4dp), DOW row (~12dp)
        float availH = Math.max(72f, maxH - 64f);
        float estCellW = gridW / 7f;
        float estCellH = availH / 5f;
        float ratio = estCellH / Math.max(1f, estCellW);
        return Math.max(0.62f, Math.min(0.95f, ratio));
    }

    private static Bitmap renderCompactSplitGridBitmap(
        int year,
        int monthZeroBased,
        int todayDay,
        TanggalanWidgetSpec.PaletteColors pal,
        boolean dark,
        boolean startSunday,
        int hijriOffset,
        WidgetPrefs.DayMarkers markers,
        float textScale,
        float cellHeightRatio
    ) {
        final int widthPx = TanggalanWidgetSpec.MAX_BITMAP_WIDTH_PX;
        final float padX = 2f;
        final float gap = 6f;
        final float dowHeaderH = 26f;
        final float cellW = (widthPx - padX * 2f - gap * 6f) / 7f;
        final float cellH = cellW * cellHeightRatio;
        final float corner = Math.min(cellW, cellH) * 0.28f;

        Calendar firstCal = Calendar.getInstance();
        firstCal.clear();
        firstCal.set(year, monthZeroBased, 1);
        int daysInMonth = firstCal.getActualMaximum(Calendar.DAY_OF_MONTH);
        int firstDowSun = firstCal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;
        int leadingBlanks = startSunday ? firstDowSun : (firstDowSun + 6) % 7;

        int rowCount = 5;
        int startOffset = 0;
        if (leadingBlanks + daysInMonth > 35) {
            // Shift down by 1 week only when today is in the last row, keeping a clean 5-row window
            int todayIdx = leadingBlanks + todayDay - 1;
            if (todayIdx >= 35) {
                startOffset = 7;
            }
        }
        final int heightPx = Math.round(dowHeaderH + rowCount * cellH + (rowCount - 1) * gap + 4f);

        Bitmap bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        int cardBg = pal.bg(dark);
        // Solid background fill so every pixel of the grid bitmap is 100% opaque
        canvas.drawColor(cardBg);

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
        dowPaint.setTextSize(17f * Math.min(1.06f, textScale));
        Paint.FontMetrics dowFm = dowPaint.getFontMetrics();
        float dowBaseline = dowHeaderH * 0.50f - (dowFm.ascent + dowFm.descent) * 0.5f;

        for (int c = 0; c < 7; c++) {
            boolean isSunday = startSunday ? (c == 0) : (c == 6);
            dowPaint.setColor(
                isSunday ? WidgetPrefs.getHolidayTextColor(dark) : WidgetPrefs.getTextMuted(dark)
            );
            float cx = padX + c * (cellW + gap) + cellW * 0.5f;
            canvas.drawText(dowLabels[c], cx, dowBaseline, dowPaint);
        }

        // Solid timeline band (day 1 -> today)
        Paint bandPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        bandPaint.setStyle(Paint.Style.FILL);
        bandPaint.setColor(pal.timelineBand(dark));
        for (int r = 0; r < rowCount; r++) {
            int rowFirstCol = -1;
            int rowLastCol = -1;
            for (int c = 0; c < 7; c++) {
                int idx = startOffset + r * 7 + c;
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
                canvas.drawRoundRect(new RectF(left, top, right, bottom), corner, corner, bandPaint);
            }
        }

        Paint cellPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        cellPaint.setStyle(Paint.Style.FILL);

        Paint numPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        numPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
        numPaint.setTextAlign(Paint.Align.CENTER);
        numPaint.setTextSize(23f * Math.min(1.06f, Math.max(0.90f, textScale)));

        Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL));
        subPaint.setTextAlign(Paint.Align.CENTER);
        subPaint.setTextSize(12.2f * Math.min(1.06f, Math.max(0.90f, textScale)));

        float outAlpha = dark
            ? TanggalanWidgetSpec.OUT_OF_MONTH_ALPHA_DARK
            : TanggalanWidgetSpec.OUT_OF_MONTH_ALPHA_LIGHT;
        int outCellFill = TanggalanWidgetSpec.blendOpaque(pal.cellTint(dark), cardBg, 0.35f);

        for (int r = 0; r < rowCount; r++) {
            for (int c = 0; c < 7; c++) {
                int idx = startOffset + r * 7 + c;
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

                if (isToday) {
                    cellPaint.setColor(pal.primary);
                    canvas.drawRoundRect(rect, corner, corner, cellPaint);
                } else if (isStartCap) {
                    cellPaint.setColor(pal.timelineCap(dark));
                    canvas.drawRoundRect(rect, corner, corner, cellPaint);
                } else if (inMonth && cDay > todayDay) {
                    cellPaint.setColor(pal.cellTint(dark));
                    canvas.drawRoundRect(rect, corner, corner, cellPaint);
                } else if (!inMonth) {
                    cellPaint.setColor(outCellFill);
                    canvas.drawRoundRect(rect, corner, corner, cellPaint);
                }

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

                WidgetPrefs.HijriDate hd = WidgetPrefs.computeHijri(cYear, cMonth, cDay, hijriOffset);
                String pasLetter = pasaranSingleLetter(cYear, cMonth, cDay);
                String cellSub = hd.day + "·" + pasLetter;

                int subColor = isToday
                    ? TanggalanWidgetSpec.blendOpaque(Color.WHITE, pal.primary, 0.88f)
                    : WidgetPrefs.getTextMuted(dark);
                if (!inMonth) {
                    subColor = TanggalanWidgetSpec.blendOpaque(subColor, outCellFill, outAlpha);
                }
                subPaint.setColor(subColor);

                float cx = left + cellW * 0.5f;
                float numY = top + cellH * 0.40f - (numPaint.ascent() + numPaint.descent()) * 0.5f;
                float subY = top + cellH * 0.76f - (subPaint.ascent() + subPaint.descent()) * 0.5f;

                canvas.drawText(String.valueOf(cDay), cx, numY, numPaint);
                canvas.drawText(cellSub, cx, subY, subPaint);
            }
        }

        return bitmap;
    }

    private static String pasaranSingleLetter(int year, int monthZeroBased, int day) {
        String p = WidgetPrefs.computePasaran(year, monthZeroBased, day);
        if (p.startsWith("L")) return PASARAN_LETTER[0];
        if (p.startsWith("Pa")) return PASARAN_LETTER[1];
        if (p.startsWith("Po")) return PASARAN_LETTER[2];
        if (p.startsWith("W")) return PASARAN_LETTER[3];
        return PASARAN_LETTER[4];
    }

    private static String shortTitle(String s, int maxLen) {
        if (s == null) return "";
        String t = s.trim();
        if (t.length() <= maxLen) return t;
        int space = t.indexOf(' ');
        if (space > 0 && space <= maxLen) return t.substring(0, space);
        return t.substring(0, maxLen).trim() + "…";
    }

    private static Calendar parseCalendarOrNull(String isoDate) {
        if (isoDate == null || isoDate.length() < 10) return null;
        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        fmt.setLenient(false);
        try {
            Date d = fmt.parse(isoDate.substring(0, 10));
            if (d == null) return null;
            Calendar cal = Calendar.getInstance();
            cal.setTime(d);
            return cal;
        } catch (ParseException ignored) {
            return null;
        }
    }
}
