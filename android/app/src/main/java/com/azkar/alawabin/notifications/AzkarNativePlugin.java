package com.azkar.alawabin.notifications;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.azkar.alawabin.notifications.AzkarNotificationScheduler.SyncResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;

/**
 * Capacitor 8 native Android bridge plugin "AzkarNative" exposing:
 * - Deterministic AlarmManager + WorkManager 7-day notification scheduling
 * - Notification, Exact Alarm, and Battery Optimization permission checks & Settings deep-links
 * - Cold-start / NewIntent notification tap routing
 * - Foreground alarm delivery without duplicate system notification
 */
@CapacitorPlugin(
    name = "AzkarNative",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class AzkarNativePlugin extends Plugin {

    private static final String EVENT_NOTIFICATION_TAP = "notificationTap";
    private static final String EVENT_ALARM_FIRED = "alarmFired";
    private static final String EVENT_APP_RESUMED = "appResumed";

    private static volatile WeakReference<AzkarNativePlugin> activeInstance = new WeakReference<>(null);
    private volatile boolean isResumed = false;

    @Override
    public void load() {
        activeInstance = new WeakReference<>(this);
        Activity activity = getActivity();
        if (activity != null) {
            handleNotificationIntent(activity.getIntent());
        }
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        isResumed = true;
        activeInstance = new WeakReference<>(this);
        if (bridge == null) return;
        bridge.execute(() -> {
            Context ctx = getContext();
            Activity act = getActivity();
            if (ctx == null) return;
            JSObject snapshot = buildStatusObject(ctx, act);
            notifyListeners(EVENT_APP_RESUMED, snapshot);
        });
    }

    @Override
    protected void handleOnPause() {
        isResumed = false;
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        isResumed = false;
        AzkarNativePlugin current = activeInstance.get();
        if (current == this) {
            activeInstance = new WeakReference<>(null);
        }
        super.handleOnDestroy();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handleNotificationIntent(intent);
    }

    private void handleNotificationIntent(Intent intent) {
        if (intent == null) return;
        if (!intent.getBooleanExtra(AzkarNotificationScheduler.EXTRA_FROM_NOTIFICATION, false)) {
            return;
        }
        intent.removeExtra(AzkarNotificationScheduler.EXTRA_FROM_NOTIFICATION);

        String kind = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_KIND);
        String chapterId = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_CHAPTER_ID);
        String tab = intent.getStringExtra(AzkarNotificationScheduler.EXTRA_TAB);

        JSObject data = new JSObject();
        data.put("kind", kind != null && !kind.isEmpty() ? kind : "general");
        if (chapterId != null && !chapterId.isEmpty()) {
            data.put("chapterId", chapterId);
        }
        if (tab != null && !tab.isEmpty()) {
            data.put("tab", tab);
        }

        // Retain until JS attaches listener on cold start
        notifyListeners(EVENT_NOTIFICATION_TAP, data, true);
    }

    public static boolean dispatchForegroundAlarm(JSObject payload) {
        AzkarNativePlugin plugin = activeInstance.get();
        if (plugin == null || !plugin.isResumed || plugin.bridge == null) {
            return false;
        }
        if (!plugin.hasListeners(EVENT_ALARM_FIRED)) {
            return false;
        }
        Activity activity = plugin.getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            return false;
        }
        activity.runOnUiThread(() -> plugin.notifyListeners(EVENT_ALARM_FIRED, payload));
        return true;
    }

    private static String computeNotificationPermissionStatus(Context context, Activity activity) {
        boolean channelEnabled = NotificationManagerCompat.from(context).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return channelEnabled ? "granted" : "denied";
        }
        boolean granted = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
        if (granted) {
            return channelEnabled ? "granted" : "denied";
        }
        SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(
            AzkarNotificationScheduler.PREFS_SCHEDULED_IDS,
            Context.MODE_PRIVATE
        );
        boolean requestedBefore = prefs.getBoolean(AzkarNotificationScheduler.PREF_KEY_NOTIF_PERM_REQUESTED, false);
        if (requestedBefore && activity != null) {
            boolean shouldShowRationale = ActivityCompat.shouldShowRequestPermissionRationale(
                activity,
                Manifest.permission.POST_NOTIFICATIONS
            );
            if (!shouldShowRationale) {
                return "denied";
            }
        }
        return "prompt";
    }

    private static String computeExactAlarmStatus(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return "granted";
        }
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return "unsupported";
        return am.canScheduleExactAlarms() ? "granted" : "prompt";
    }

    private static boolean computeIgnoringBatteryOptimizations(Context context) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm == null) return false;
        return pm.isIgnoringBatteryOptimizations(context.getPackageName());
    }

    private static JSObject buildStatusObject(Context context, Activity activity) {
        Context appCtx = context.getApplicationContext();
        SharedPreferences prefs = appCtx.getSharedPreferences(
            AzkarNotificationScheduler.PREFS_SCHEDULED_IDS,
            Context.MODE_PRIVATE
        );

        JSObject ret = new JSObject();
        ret.put("notificationPermission", computeNotificationPermissionStatus(appCtx, activity));
        ret.put("exactAlarmStatus", computeExactAlarmStatus(appCtx));
        ret.put("ignoringBatteryOptimizations", computeIgnoringBatteryOptimizations(appCtx));
        ret.put("workScheduled", AzkarMaintenanceWorker.isPeriodicWorkScheduled(appCtx));
        ret.put("scheduledCount", prefs.getInt(AzkarNotificationScheduler.PREF_KEY_SCHEDULED_COUNT, 0));
        ret.put("usedExactAlarms", prefs.getBoolean(AzkarNotificationScheduler.PREF_KEY_USED_EXACT, false));
        ret.put("lastSyncAtMs", prefs.getLong(AzkarNotificationScheduler.PREF_KEY_LAST_SYNC_MS, 0L));
        return ret;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        bridge.execute(() -> {
            JSObject ret = buildStatusObject(getContext(), getActivity());
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        Context ctx = getContext();
        Activity act = getActivity();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("status", computeNotificationPermissionStatus(ctx, act));
            call.resolve(ret);
            return;
        }
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("status", computeNotificationPermissionStatus(ctx, act));
            call.resolve(ret);
            return;
        }
        SharedPreferences prefs = ctx.getApplicationContext().getSharedPreferences(
            AzkarNotificationScheduler.PREFS_SCHEDULED_IDS,
            Context.MODE_PRIVATE
        );
        prefs.edit().putBoolean(AzkarNotificationScheduler.PREF_KEY_NOTIF_PERM_REQUESTED, true).apply();
        requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("status", computeNotificationPermissionStatus(getContext(), getActivity()));
        call.resolve(ret);
    }

    @PluginMethod
    public void syncNotifications(PluginCall call) {
        bridge.execute(() -> {
            SyncResult res = AzkarNotificationScheduler.syncFromPreferences(getContext());
            JSObject ret = new JSObject();
            ret.put("ok", res.ok);
            ret.put("scheduledCount", res.scheduledCount);
            ret.put("permissionGranted", res.permissionGranted);
            ret.put("exactAlarmsGranted", res.exactAlarmsGranted);
            ret.put("usedExactAlarms", res.usedExactAlarms);
            ret.put("workScheduled", res.workScheduled);
            if (res.error != null) {
                ret.put("error", res.error);
            }
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void cancelNotifications(PluginCall call) {
        bridge.execute(() -> {
            AzkarNotificationScheduler.cancelAll(getContext());
            call.resolve();
        });
    }

    @PluginMethod
    public void sendTestNotification(PluginCall call) {
        String title = call.getString("title", "أذكار الأوابين");
        String body = call.getString(
            "body",
            "الإشعارات تعمل بنجاح! ستصلك تنبيهات الصلاة والأذكار في أوقاتها بإذن الله."
        );
        boolean soundEnabled = Boolean.TRUE.equals(call.getBoolean("soundEnabled", true));
        String accentHex = call.getString("accentHex", "#6B21A8");

        bridge.execute(() -> {
            boolean sent = AzkarNotificationScheduler.scheduleTestNotification(
                getContext(),
                title,
                body,
                soundEnabled,
                accentHex
            );
            JSObject ret = new JSObject();
            ret.put("sent", sent);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        Context ctx = getContext();
        Activity act = getActivity();
        if (act == null) {
            call.reject("Activity unavailable");
            return;
        }
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            opened = tryStartActivity(act, intent);
        }
        if (!opened) {
            opened = openAppDetailsFallback(act, ctx);
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        ret.put("exactAlarmStatus", computeExactAlarmStatus(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Context ctx = getContext();
        Activity act = getActivity();
        if (act == null) {
            call.reject("Activity unavailable");
            return;
        }
        boolean opened = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
            opened = tryStartActivity(act, intent);
        }
        if (!opened) {
            opened = openAppDetailsFallback(act, ctx);
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openBatteryOptimizationSettings(PluginCall call) {
        Context ctx = getContext();
        Activity act = getActivity();
        if (act == null) {
            call.reject("Activity unavailable");
            return;
        }
        Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
        boolean opened = tryStartActivity(act, intent);
        if (!opened) {
            opened = openAppDetailsFallback(act, ctx);
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        ret.put("ignoringBatteryOptimizations", computeIgnoringBatteryOptimizations(ctx));
        call.resolve(ret);
    }

    private static boolean tryStartActivity(Activity activity, Intent intent) {
        try {
            activity.startActivity(intent);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean openAppDetailsFallback(Activity activity, Context context) {
        Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        fallback.setData(Uri.parse("package:" + context.getPackageName()));
        return tryStartActivity(activity, fallback);
    }
}
