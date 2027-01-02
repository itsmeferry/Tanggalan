package com.tanggalan.fsw;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.tanggalan.fsw.widgets.WidgetPrefs;
import java.util.Calendar;
import java.util.concurrent.TimeUnit;

public class DateIconMidnightWorker extends Worker {
    private static final String UNIQUE_WORK_NAME = "tanggalan_midnight_date_icon";

    public DateIconMidnightWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context appContext = getApplicationContext();
        DynamicDateIconManager.sync(appContext);
        WidgetPrefs.refreshAllWidgets(appContext);
        scheduleNextMidnight(appContext);
        return Result.success();
    }

    public static void scheduleNextMidnight(Context context) {
        Calendar now = Calendar.getInstance();
        Calendar nextMidnight = Calendar.getInstance();
        nextMidnight.add(Calendar.DAY_OF_YEAR, 1);
        nextMidnight.set(Calendar.HOUR_OF_DAY, 0);
        nextMidnight.set(Calendar.MINUTE, 0);
        nextMidnight.set(Calendar.SECOND, 5);
        nextMidnight.set(Calendar.MILLISECOND, 0);

        long delayMs = Math.max(60_000L, nextMidnight.getTimeInMillis() - now.getTimeInMillis());
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(DateIconMidnightWorker.class)
            .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
            .build();

        WorkManager.getInstance(context.getApplicationContext()).enqueueUniqueWork(
            UNIQUE_WORK_NAME,
            ExistingWorkPolicy.REPLACE,
            request
        );
    }
}
