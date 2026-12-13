package com.azkar.alawabin.notifications;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.azkar.alawabin.notifications.AzkarNotificationScheduler.SyncResult;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Periodic WorkManager maintenance worker that keeps the 7-day native alarm schedule populated
 * in the background without ever launching WebView.
 */
public class AzkarMaintenanceWorker extends Worker {

    public static final String WORK_NAME_PERIODIC = "azkar_notifications_daily_maintenance";
    public static final String WORK_NAME_IMMEDIATE = "azkar_notifications_immediate_resync";

    public AzkarMaintenanceWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        SyncResult res = AzkarNotificationScheduler.syncFromPreferences(getApplicationContext());
        if (res.ok) {
            return Result.success();
        }
        return getRunAttemptCount() < 3 ? Result.retry() : Result.failure();
    }

    public static boolean ensurePeriodicMaintenance(Context context) {
        try {
            WorkManager wm = WorkManager.getInstance(context.getApplicationContext());
            PeriodicWorkRequest periodic = new PeriodicWorkRequest.Builder(
                AzkarMaintenanceWorker.class,
                24, TimeUnit.HOURS,
                3, TimeUnit.HOURS
            )
                .setConstraints(new Constraints.Builder().build())
                .build();

            wm.enqueueUniquePeriodicWork(
                WORK_NAME_PERIODIC,
                ExistingPeriodicWorkPolicy.KEEP,
                periodic
            );
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void cancelPeriodicMaintenance(Context context) {
        try {
            WorkManager.getInstance(context.getApplicationContext()).cancelUniqueWork(WORK_NAME_PERIODIC);
        } catch (Exception ignored) {
            // Safe ignore
        }
    }

    public static void enqueueImmediateResync(Context context) {
        try {
            WorkManager wm = WorkManager.getInstance(context.getApplicationContext());
            OneTimeWorkRequest immediate = new OneTimeWorkRequest.Builder(AzkarMaintenanceWorker.class)
                .setConstraints(new Constraints.Builder().build())
                .build();
            wm.enqueueUniqueWork(WORK_NAME_IMMEDIATE, ExistingWorkPolicy.REPLACE, immediate);
        } catch (Exception ignored) {
            // Safe ignore
        }
    }

    /**
     * Must only be called from a background executor thread.
     */
    public static boolean isPeriodicWorkScheduled(Context context) {
        try {
            WorkManager wm = WorkManager.getInstance(context.getApplicationContext());
            List<WorkInfo> infos = wm.getWorkInfosForUniqueWork(WORK_NAME_PERIODIC).get(2, TimeUnit.SECONDS);
            if (infos == null) return false;
            for (WorkInfo info : infos) {
                WorkInfo.State state = info.getState();
                if (state == WorkInfo.State.ENQUEUED || state == WorkInfo.State.RUNNING || state == WorkInfo.State.BLOCKED) {
                    return true;
                }
            }
            return false;
        } catch (Exception ignored) {
            return false;
        }
    }
}
