package com.azkar.alawabin.notifications;

import android.Manifest;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.azkar.alawabin.MainActivity;
import com.azkar.alawabin.R;
import com.getcapacitor.JSObject;

/**
 * Receives scheduled AlarmManager broadcasts for Azkar Alawabin reminders.
 * Drops stale deliveries (>20m late), delegates active foreground alerts to the modal UI
 * without double notifications, and displays rich Android notifications otherwise.
 */
public class AzkarAlarmReceiver extends BroadcastReceiver {

    public static final long STALE_WINDOW_MS = 20L * 60L * 1000L; // 20 minutes

    public static boolean isAlarmStale(long scheduledAtMs, long nowMs) {
        return scheduledAtMs > 0L && (nowMs - scheduledAtMs) > STALE_WINDOW_MS;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (action != null && !AzkarNotificationScheduler.ACTION_ALARM.equals(action)) {
            return;
        }

        int id = intent.getIntExtra(AzkarNotificationScheduler.EXTRA_ID, 0);
        String title = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_TITLE);
        String body = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_BODY);
        String kind = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_KIND);
        String chapterId = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_CHAPTER_ID);
        String tab = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_TAB);
        String timeLabel = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_TIME_LABEL);
        long scheduledAtMs = intent.getLongExtra(AzkarNotificationScheduler.EXTRA_SCHEDULED_AT_MS, 0L);
        boolean soundEnabled = intent.getBooleanExtra(AzkarNotificationScheduler.EXTRA_SOUND_ENABLED, true);
        int accentColor = intent.getIntExtra(AzkarNotificationScheduler.EXTRA_ACCENT_COLOR, 0xFF6B21A8);
        boolean isTest = intent.getBooleanExtra(AzkarNotificationScheduler.EXTRA_IS_TEST, false);

        if (title == null || title.isEmpty()) {
            title = "أذكار الأوابين";
        }
        if (body == null) {
            body = "";
        }
        if (kind == null || kind.isEmpty()) {
            kind = "prayer";
        }

        // Guard against firing missed/delayed alarms long after their scheduled window
        if (!isTest && isAlarmStale(scheduledAtMs, System.currentTimeMillis())) {
            return;
        }

        // Coordinate with resumed foreground WebView so AlertModal and Android notification never double-fire
        if (!isTest) {
            JSObject payload = new JSObject();
            payload.put("id", id);
            payload.put("kind", kind);
            payload.put("title", title);
            payload.put("body", body);
            payload.put("timeLabel", timeLabel != null ? timeLabel : "");
            if (chapterId != null && !chapterId.isEmpty()) {
                payload.put("chapterId", chapterId);
            }
            if (tab != null && !tab.isEmpty()) {
                payload.put("tab", tab);
            }
            payload.put("scheduledAtMs", scheduledAtMs);

            if (AzkarNativePlugin.dispatchForegroundAlarm(payload)) {
                return;
            }
        }

        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }

        AzkarNotificationScheduler.ensureChannels(
            context,
            String.format("#%06X", (0xFFFFFF & accentColor))
        );

        Intent tapIntent = new Intent(context, MainActivity.class);
        tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        tapIntent.putExtra(AzkarNotificationScheduler.EXTRA_FROM_NOTIFICATION, true);
        tapIntent.putExtra(AzkarNotificationScheduler.EXTRA_KIND, kind);
        if (chapterId != null && !chapterId.isEmpty()) {
            tapIntent.putExtra(AzkarNotificationScheduler.EXTRA_CHAPTER_ID, chapterId);
        }
        if (tab != null && !tab.isEmpty()) {
            tapIntent.putExtra(AzkarNotificationScheduler.EXTRA_TAB, tab);
        }

        PendingIntent tapPendingIntent = PendingIntent.getActivity(
            context,
            id,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String channelId = soundEnabled
            ? AzkarNotificationScheduler.CHANNEL_SOUND_ID
            : AzkarNotificationScheduler.CHANNEL_SILENT_ID;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_stat_azkar)
            .setColor(accentColor)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(soundEnabled ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(tapPendingIntent);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            if (soundEnabled) {
                Uri soundUri = Uri.parse(
                    ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/" + R.raw.azkar_chime
                );
                builder.setSound(soundUri);
                builder.setVibrate(new long[] { 0L, 180L, 120L, 220L });
            } else {
                builder.setSilent(true);
            }
        }

        try {
            NotificationManagerCompat.from(context).notify(id, builder.build());
        } catch (SecurityException ignored) {
            // Permission may have been revoked between check and notify
        }
    }
}
