package com.azkar.alawabin.notifications;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.azkar.alawabin.R;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.CityMeta;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.LibyaDateParts;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.PrayerBreakdown;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.PrayerId;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.QiyamResult;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.WhiteDaysResult;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Core deterministic notification scheduler running natively on Android AlarmManager
 * backed by Capacitor Preferences ("CapacitorStorage") and maintained by WorkManager.
 */
public final class AzkarNotificationScheduler {

    private AzkarNotificationScheduler() {}

    public static final String PREFS_CAPACITOR = "CapacitorStorage";
    public static final String KEY_CITY_META = "azkar_city_meta_v1";
    public static final String KEY_REMINDERS = "azkar_reminders_v1";
    public static final String KEY_SETTINGS = "azkar_settings_v1";

    public static final String PREFS_SCHEDULED_IDS = "azkar_scheduled_ids";
    public static final String PREF_KEY_IDS_SET = "scheduled_ids";
    public static final String PREF_KEY_LAST_SYNC_MS = "last_sync_at_ms";
    public static final String PREF_KEY_SCHEDULED_COUNT = "scheduled_count";
    public static final String PREF_KEY_USED_EXACT = "used_exact";
    public static final String PREF_KEY_NOTIF_PERM_REQUESTED = "post_notif_requested";

    public static final String CHANNEL_SOUND_ID = "azkar_reminders_sound_v2";
    public static final String CHANNEL_SILENT_ID = "azkar_reminders_silent_v2";
    public static final String LEGACY_CHANNEL_SOUND_ID = "azkar_reminders_sound";
    public static final String LEGACY_CHANNEL_SILENT_ID = "azkar_reminders_silent";

    public static final String ACTION_ALARM = "com.azkar.alawabin.ACTION_ALARM";
    public static final String EXTRA_ID = "azkar_alarm_id";
    public static final String EXTRA_TITLE = "azkar_alarm_title";
    public static final String EXTRA_BODY = "azkar_alarm_body";
    public static final String EXTRA_KIND = "azkar_alarm_kind";
    public static final String EXTRA_CHAPTER_ID = "azkar_alarm_chapter_id";
    public static final String EXTRA_TAB = "azkar_alarm_tab";
    public static final String EXTRA_TIME_LABEL = "azkar_alarm_time_label";
    public static final String EXTRA_SCHEDULED_AT_MS = "azkar_alarm_scheduled_at_ms";
    public static final String EXTRA_SOUND_ENABLED = "azkar_alarm_sound_enabled";
    public static final String EXTRA_ACCENT_COLOR = "azkar_alarm_accent_color";
    public static final String EXTRA_IS_TEST = "azkar_alarm_is_test";
    public static final String EXTRA_FROM_NOTIFICATION = "azkar_from_notification";

    public static final int ROLLING_DAYS = 7;
    public static final int MAX_SCHEDULED_NOTIFICATIONS = 120;
    public static final int TEST_NOTIFICATION_ID = 99001;
    public static final long FUTURE_CUTOFF_MS = 15_000L;

    public static final int SLOT_FAJR = 1;
    public static final int SLOT_SUNRISE = 2;
    public static final int SLOT_DHUHR = 3;
    public static final int SLOT_ASR = 4;
    public static final int SLOT_MAGHRIB = 5;
    public static final int SLOT_ISHA = 6;
    public static final int SLOT_DUHA = 10;
    public static final int SLOT_QIYAM = 20;
    public static final int SLOT_WHITE_DAYS_EVE = 30;
    public static final int SLOT_WHITE_DAYS_DAY = 31;
    public static final int SLOT_MON_THU_FASTING = 40;
    public static final int SLOT_FRIDAY_DUA = 50;
    public static final int SLOT_FRIDAY_KAHF = 51;
    public static final int CUSTOM_SLOT_BASE = 100;
    public static final int CUSTOM_SLOT_RANGE = 900; // [100..999]

    private static final int DEFAULT_ACCENT_COLOR = 0xFF6B21A8;

    private static final Map<String, String> ACCENT_HEX_BY_ID;
    static {
        Map<String, String> map = new HashMap<>();
        map.put("purple", "#6B21A8");
        map.put("blue", "#1D4ED8");
        map.put("teal", "#0F766E");
        map.put("orange", "#EA580C");
        map.put("red", "#DC2626");
        map.put("pink", "#DB2777");
        ACCENT_HEX_BY_ID = Collections.unmodifiableMap(map);
    }

    public static final class CustomReminderEntry {
        public final String id;
        public final String chapterId;
        public final String chapterTitle;
        public final String timeHHMM;
        public final boolean enabled;
        public final String note;

        public CustomReminderEntry(
            String id,
            String chapterId,
            String chapterTitle,
            String timeHHMM,
            boolean enabled,
            String note
        ) {
            this.id = id;
            this.chapterId = chapterId;
            this.chapterTitle = chapterTitle;
            this.timeHHMM = timeHHMM;
            this.enabled = enabled;
            this.note = note;
        }
    }

    public static final class ReminderConfig {
        public final String cityId;
        public final boolean notificationsEnabled;
        public final boolean soundEnabled;
        public final Map<PrayerId, Boolean> prayerAlerts;
        public final boolean duhaEnabled;
        public final String duhaMode;
        public final String duhaCustomTime;
        public final boolean qiyamEnabled;
        public final String qiyamMode;
        public final String qiyamCustomTime;
        public final boolean whiteDaysEnabled;
        public final boolean whiteDaysNotifyEve;
        public final boolean whiteDaysNotifyDays;
        public final String whiteDaysEveTime;
        public final String whiteDaysMorningTime;
        public final boolean monThuFastingEnabled;
        public final boolean fridayDuaEnabled;
        public final int fridayDuaMinutesBeforeMaghrib;
        public final boolean fridayKahfEnabled;
        public final String fridayKahfTime;
        public final List<CustomReminderEntry> customAdhkarReminders;

        public ReminderConfig(
            String cityId,
            boolean notificationsEnabled,
            boolean soundEnabled,
            Map<PrayerId, Boolean> prayerAlerts,
            boolean duhaEnabled,
            String duhaMode,
            String duhaCustomTime,
            boolean qiyamEnabled,
            String qiyamMode,
            String qiyamCustomTime,
            boolean whiteDaysEnabled,
            boolean whiteDaysNotifyEve,
            boolean whiteDaysNotifyDays,
            String whiteDaysEveTime,
            String whiteDaysMorningTime,
            boolean monThuFastingEnabled,
            boolean fridayDuaEnabled,
            int fridayDuaMinutesBeforeMaghrib,
            boolean fridayKahfEnabled,
            String fridayKahfTime,
            List<CustomReminderEntry> customAdhkarReminders
        ) {
            this.cityId = cityId;
            this.notificationsEnabled = notificationsEnabled;
            this.soundEnabled = soundEnabled;
            this.prayerAlerts = prayerAlerts;
            this.duhaEnabled = duhaEnabled;
            this.duhaMode = duhaMode;
            this.duhaCustomTime = duhaCustomTime;
            this.qiyamEnabled = qiyamEnabled;
            this.qiyamMode = qiyamMode;
            this.qiyamCustomTime = qiyamCustomTime;
            this.whiteDaysEnabled = whiteDaysEnabled;
            this.whiteDaysNotifyEve = whiteDaysNotifyEve;
            this.whiteDaysNotifyDays = whiteDaysNotifyDays;
            this.whiteDaysEveTime = whiteDaysEveTime;
            this.whiteDaysMorningTime = whiteDaysMorningTime;
            this.monThuFastingEnabled = monThuFastingEnabled;
            this.fridayDuaEnabled = fridayDuaEnabled;
            this.fridayDuaMinutesBeforeMaghrib = fridayDuaMinutesBeforeMaghrib;
            this.fridayKahfEnabled = fridayKahfEnabled;
            this.fridayKahfTime = fridayKahfTime;
            this.customAdhkarReminders = customAdhkarReminders;
        }
    }

    public static final class ScheduledPlanItem {
        public final int id;
        public final long triggerAtMs;
        public final String title;
        public final String body;
        public final String kind;
        public final String chapterId;
        public final String tab;
        public final String timeLabel;

        public ScheduledPlanItem(
            int id,
            long triggerAtMs,
            String title,
            String body,
            String kind,
            String chapterId,
            String tab,
            String timeLabel
        ) {
            this.id = id;
            this.triggerAtMs = triggerAtMs;
            this.title = title;
            this.body = body;
            this.kind = kind;
            this.chapterId = chapterId;
            this.tab = tab;
            this.timeLabel = timeLabel;
        }
    }

    public static final class SyncResult {
        public final boolean ok;
        public final int scheduledCount;
        public final boolean permissionGranted;
        public final boolean exactAlarmsGranted;
        public final boolean usedExactAlarms;
        public final boolean workScheduled;
        public final String error;

        public SyncResult(
            boolean ok,
            int scheduledCount,
            boolean permissionGranted,
            boolean exactAlarmsGranted,
            boolean usedExactAlarms,
            boolean workScheduled,
            String error
        ) {
            this.ok = ok;
            this.scheduledCount = scheduledCount;
            this.permissionGranted = permissionGranted;
            this.exactAlarmsGranted = exactAlarmsGranted;
            this.usedExactAlarms = usedExactAlarms;
            this.workScheduled = workScheduled;
            this.error = error;
        }
    }

    public static int stableStringHash32(String value) {
        if (value == null) return 0;
        int hash = 0;
        for (int i = 0; i < value.length(); i++) {
            hash = 31 * hash + value.charAt(i);
        }
        return hash;
    }

    public static int computeDeterministicNotificationId(int year, int month, int day, int slotCode) {
        long epochDay = LocalDate.of(year, month, day).toEpochDay();
        int dayBucket = (int) Math.floorMod(epochDay, 1000L);
        int safeSlot = ((slotCode % 1000) + 1000) % 1000;
        return 1_000_000 + (dayBucket * 1000) + safeSlot;
    }

    public static int allocateCustomReminderSlot(String reminderId, Set<Integer> usedSlots) {
        int baseOffset = (stableStringHash32(reminderId) & 0x7fffffff) % CUSTOM_SLOT_RANGE;
        for (int probe = 0; probe < CUSTOM_SLOT_RANGE; probe++) {
            int candidate = CUSTOM_SLOT_BASE + ((baseOffset + probe) % CUSTOM_SLOT_RANGE);
            if (!usedSlots.contains(candidate)) {
                usedSlots.add(candidate);
                return candidate;
            }
        }
        return -1;
    }

    private static int slotForPrayer(PrayerId id) {
        switch (id) {
            case FAJR: return SLOT_FAJR;
            case SUNRISE: return SLOT_SUNRISE;
            case DHUHR: return SLOT_DHUHR;
            case ASR: return SLOT_ASR;
            case MAGHRIB: return SLOT_MAGHRIB;
            case ISHA: return SLOT_ISHA;
            default: return SLOT_FAJR;
        }
    }

    public static List<ScheduledPlanItem> buildPlan(
        CityMeta city,
        ReminderConfig config,
        boolean useArabicDigits,
        long nowMs,
        HijriDateProvider hijriProvider
    ) {
        if (config == null || !config.notificationsEnabled) {
            return Collections.emptyList();
        }

        LibyaDateParts todayParts = LibyaPrayerCalculator.getLibyaDateParts(nowMs);
        LocalDate startDate = LocalDate.of(todayParts.year, todayParts.month, todayParts.day);
        long cutoffMs = nowMs + FUTURE_CUTOFF_MS;

        List<CustomReminderEntry> sortedCustom = new ArrayList<>(config.customAdhkarReminders);
        Collections.sort(sortedCustom, Comparator.comparing(item -> item.id));

        List<ScheduledPlanItem> candidates = new ArrayList<>();

        for (int dayOffset = 0; dayOffset < ROLLING_DAYS; dayOffset++) {
            LocalDate date = startDate.plusDays(dayOffset);
            int y = date.getYear();
            int m = date.getMonthValue();
            int d = date.getDayOfMonth();
            // Java DayOfWeek: MON(1)..SUN(7) -> Sun=0..Sat=6
            int weekdayIdx = date.getDayOfWeek().getValue() % 7;

            PrayerBreakdown breakdown = LibyaPrayerCalculator.calculatePrayersBreakdownForDate(city, y, m, d);

            // 1. 6 Daily Prayer Times
            for (PrayerId pid : PrayerId.values()) {
                Boolean enabled = config.prayerAlerts.get(pid);
                if (enabled == null || !enabled) continue;
                int mins = breakdown.finalMinutes.get(pid);
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, mins);
                if (atMs <= cutoffMs) continue;

                String prayerName = (pid == PrayerId.DHUHR && weekdayIdx == 5)
                    ? "صلاة الجمعة"
                    : pid.arabicName;
                String time12h = LibyaPrayerCalculator.formatMinutesTo12h(mins);
                String rawTitle = "حان الآن موعد " + prayerName;
                String rawBody = "دخل وقت " + prayerName + " بتوقيت ليبيا (" + city.name + ") الساعة " + time12h + ".";
                int notifId = computeDeterministicNotificationId(y, m, d, slotForPrayer(pid));

                candidates.add(new ScheduledPlanItem(
                    notifId,
                    atMs,
                    LibyaPrayerCalculator.formatDigits(rawTitle, useArabicDigits),
                    LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                    "prayer",
                    null,
                    "prayer",
                    LibyaPrayerCalculator.formatDigits(time12h, useArabicDigits)
                ));
            }

            // 2. Duha Prayer Reminder
            if (config.duhaEnabled) {
                int targetMin = breakdown.duhaStartMinutes;
                if ("best".equals(config.duhaMode)) {
                    targetMin = breakdown.duhaBestMinutes;
                } else if ("before_end_30".equals(config.duhaMode)) {
                    targetMin = Math.max(breakdown.duhaStartMinutes, breakdown.duhaEndAdjustedMinutes - 30);
                } else if ("custom".equals(config.duhaMode)) {
                    targetMin = LibyaPrayerCalculator.parseHHMMToMinutes(config.duhaCustomTime);
                }
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, targetMin);
                if (atMs > cutoffMs) {
                    String time12h = LibyaPrayerCalculator.formatMinutesTo12h(targetMin);
                    String end12h = LibyaPrayerCalculator.formatMinutesTo12h(breakdown.duhaEndAdjustedMinutes);
                    String rawBody = "دخل وقت منبّه صلاة الضحى بتوقيت ليبيا (" + city.name + ") الساعة "
                        + time12h + ". يستمر وقت الضحى حتى " + end12h + " (قبل الظهر بـ 10 دقائق).";
                    int notifId = computeDeterministicNotificationId(y, m, d, SLOT_DUHA);
                    candidates.add(new ScheduledPlanItem(
                        notifId,
                        atMs,
                        LibyaPrayerCalculator.formatDigits("حان وقت صلاة الضحى", useArabicDigits),
                        LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                        "duha",
                        null,
                        "prayer",
                        LibyaPrayerCalculator.formatDigits(time12h, useArabicDigits)
                    ));
                }
            }

            // 3. Qiyam al-Layl Reminder (predawn for calendar day)
            if (config.qiyamEnabled) {
                QiyamResult qiyam = LibyaPrayerCalculator.calculateQiyamForPredawn(city, y, m, d);
                String resolvedHHMM = qiyam.lastThirdHHMM;
                if ("before_fajr_60".equals(config.qiyamMode)) {
                    resolvedHHMM = LibyaPrayerCalculator.minutesToHHMM(qiyam.fajrMinutes - 60);
                } else if ("before_fajr_30".equals(config.qiyamMode)) {
                    resolvedHHMM = LibyaPrayerCalculator.minutesToHHMM(qiyam.fajrMinutes - 30);
                } else if ("custom".equals(config.qiyamMode)) {
                    resolvedHHMM = (config.qiyamCustomTime != null && !config.qiyamCustomTime.isEmpty())
                        ? config.qiyamCustomTime
                        : "03:00";
                }
                int targetMin = LibyaPrayerCalculator.parseHHMMToMinutes(resolvedHHMM);
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, targetMin);
                if (atMs > cutoffMs) {
                    String time12h = LibyaPrayerCalculator.formatMinutesTo12h(targetMin);
                    String rawBody = "دخل وقت منبّه قيام الليل بتوقيت ليبيا (" + city.name
                        + "). يُستحب الدعاء والاستغفار وصلاة الوتر قبل الفجر (" + qiyam.fajrLabel + ").";
                    int notifId = computeDeterministicNotificationId(y, m, d, SLOT_QIYAM);
                    candidates.add(new ScheduledPlanItem(
                        notifId,
                        atMs,
                        LibyaPrayerCalculator.formatDigits("حان وقت قيام الليل", useArabicDigits),
                        LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                        "qiyam",
                        null,
                        "prayer",
                        LibyaPrayerCalculator.formatDigits(time12h, useArabicDigits)
                    ));
                }
            }

            // 4. White Days (12th night eve & 13/14/15 mornings)
            if (config.whiteDaysEnabled) {
                WhiteDaysResult whiteInfo = LibyaPrayerCalculator.getWhiteDaysInfo(y, m, d, hijriProvider);
                if (config.whiteDaysNotifyEve && whiteInfo.isTodayEveOfWhiteDays) {
                    int eveMin = LibyaPrayerCalculator.parseHHMMToMinutes(config.whiteDaysEveTime);
                    long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, eveMin);
                    if (atMs > cutoffMs) {
                        String rawBody = "غداً يبدأ أول الأيام البيض (13، 14، 15 من " + whiteInfo.monthNameAr
                            + "). لا تنسَ تبييت نية الصيام الليلة.";
                        int notifId = computeDeterministicNotificationId(y, m, d, SLOT_WHITE_DAYS_EVE);
                        candidates.add(new ScheduledPlanItem(
                            notifId,
                            atMs,
                            LibyaPrayerCalculator.formatDigits("تذكير بصيام الأيام البيض غداً", useArabicDigits),
                            LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                            "white_days",
                            null,
                            "prayer",
                            LibyaPrayerCalculator.formatDigits(
                                LibyaPrayerCalculator.formatMinutesTo12h(eveMin),
                                useArabicDigits
                            )
                        ));
                    }
                }
                if (config.whiteDaysNotifyDays && whiteInfo.isTodayWhiteDay) {
                    int morningMin = LibyaPrayerCalculator.parseHHMMToMinutes(config.whiteDaysMorningTime);
                    long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, morningMin);
                    if (atMs > cutoffMs) {
                        String rawBody = "اليوم هو " + whiteInfo.todayHijri.day + " من " + whiteInfo.todayHijri.monthNameAr
                            + " بتوقيت ليبيا. صيام ثلاثة أيام من كل شهر كصيام الدهر.";
                        int notifId = computeDeterministicNotificationId(y, m, d, SLOT_WHITE_DAYS_DAY);
                        candidates.add(new ScheduledPlanItem(
                            notifId,
                            atMs,
                            LibyaPrayerCalculator.formatDigits(whiteInfo.headline, useArabicDigits),
                            LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                            "white_days",
                            null,
                            "prayer",
                            LibyaPrayerCalculator.formatDigits(
                                LibyaPrayerCalculator.formatMinutesTo12h(morningMin),
                                useArabicDigits
                            )
                        ));
                    }
                }
            }

            // 5. Custom Daily Adhkar Reminders (Linear Probing [100..999])
            Set<Integer> usedCustomSlots = new HashSet<>();
            for (CustomReminderEntry item : sortedCustom) {
                if (!item.enabled) continue;
                int slot = allocateCustomReminderSlot(item.id, usedCustomSlots);
                if (slot < 0) continue;

                int targetMin = LibyaPrayerCalculator.parseHHMMToMinutes(item.timeHHMM);
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, targetMin);
                if (atMs <= cutoffMs) continue;

                String chapterTitle = (item.chapterTitle != null && !item.chapterTitle.trim().isEmpty())
                    ? item.chapterTitle.trim()
                    : "أذكار يومية";
                String time12h = LibyaPrayerCalculator.formatMinutesTo12h(targetMin);
                String rawTitle = "حان موعد " + chapterTitle;
                String rawBody = (item.note != null && !item.note.trim().isEmpty())
                    ? item.note.trim() + " — تذكير يومي مجدول في «أذكار الأوابين» الساعة " + time12h + " بتوقيت ليبيا."
                    : "تذكير يومي مجدول لقراءة " + chapterTitle + " الساعة " + time12h + " بتوقيت ليبيا.";
                int notifId = computeDeterministicNotificationId(y, m, d, slot);

                candidates.add(new ScheduledPlanItem(
                    notifId,
                    atMs,
                    LibyaPrayerCalculator.formatDigits(rawTitle, useArabicDigits),
                    LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                    "custom_dhikr",
                    item.chapterId,
                    "azkar",
                    LibyaPrayerCalculator.formatDigits(time12h, useArabicDigits)
                ));
            }

            // 6. Sunday & Wednesday Mon/Thu Fasting Reminder (10 minutes before Isha)
            if (config.monThuFastingEnabled && (weekdayIdx == 0 || weekdayIdx == 3)) {
                int ishaMinutes = breakdown.finalMinutes.get(PrayerId.ISHA);
                int targetMin = (ishaMinutes - 10 + 1440) % 1440;
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, targetMin);
                if (atMs > cutoffMs) {
                    String fastingDayName = (weekdayIdx == 0) ? "الاثنين" : "الخميس";
                    String isha12h = LibyaPrayerCalculator.formatMinutesTo12h(ishaMinutes);
                    String rawTitle = "تذكير بصيام يوم " + fastingDayName + " غداً";
                    String rawBody = "تبقّى 10 دقائق على صلاة العشاء (" + isha12h + ") في " + city.name
                        + " بتوقيت ليبيا. لا تنسَ تبييت نية صيام يوم " + fastingDayName + " اغتناماً لسنة النبي ﷺ.";
                    int notifId = computeDeterministicNotificationId(y, m, d, SLOT_MON_THU_FASTING);
                    candidates.add(new ScheduledPlanItem(
                        notifId,
                        atMs,
                        LibyaPrayerCalculator.formatDigits(rawTitle, useArabicDigits),
                        LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                        "mon_thu_fasting",
                        null,
                        "prayer",
                        LibyaPrayerCalculator.formatDigits(
                            LibyaPrayerCalculator.formatMinutesTo12h(targetMin),
                            useArabicDigits
                        )
                    ));
                }
            }

            // 7. Friday Last-Hour Dua Reminder (Before Maghrib)
            if (config.fridayDuaEnabled && weekdayIdx == 5) {
                int maghribMinutes = breakdown.finalMinutes.get(PrayerId.MAGHRIB);
                int leadMins = config.fridayDuaMinutesBeforeMaghrib > 0
                    ? config.fridayDuaMinutesBeforeMaghrib
                    : 30;
                int targetMin = (maghribMinutes - leadMins + 1440) % 1440;
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, targetMin);
                if (atMs > cutoffMs) {
                    String maghrib12h = LibyaPrayerCalculator.formatMinutesTo12h(maghribMinutes);
                    String rawBody = "تبقّى " + leadMins + " دقيقة على صلاة المغرب (" + maghrib12h
                        + ") بتوقيت ليبيا (" + city.name
                        + "). هذا وقت يُرجى فيه استجابة الدعاء، فأكثر من الدعاء والذكر والتوبة.";
                    int notifId = computeDeterministicNotificationId(y, m, d, SLOT_FRIDAY_DUA);
                    candidates.add(new ScheduledPlanItem(
                        notifId,
                        atMs,
                        LibyaPrayerCalculator.formatDigits("ساعة الاستجابة قبل مغرب الجمعة", useArabicDigits),
                        LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                        "friday_dua",
                        "ts-6-istighfar-tawbah",
                        "azkar",
                        LibyaPrayerCalculator.formatDigits(
                            LibyaPrayerCalculator.formatMinutesTo12h(targetMin),
                            useArabicDigits
                        )
                    ));
                }
            }

            // 8. Friday Surah Al-Kahf Reminder
            if (config.fridayKahfEnabled && weekdayIdx == 5) {
                String kahfHHMM = (config.fridayKahfTime != null && !config.fridayKahfTime.isEmpty())
                    ? config.fridayKahfTime
                    : "11:00";
                int targetMin = LibyaPrayerCalculator.parseHHMMToMinutes(kahfHHMM);
                long atMs = LibyaPrayerCalculator.libyaMinutesToEpochMs(y, m, d, targetMin);
                if (atMs > cutoffMs) {
                    String alert12h = LibyaPrayerCalculator.formatMinutesTo12h(targetMin);
                    String rawBody = "جمعة مباركة! حان موعد التذكير الأسبوعي بقراءة سورة الكهف الساعة "
                        + alert12h + " بتوقيت ليبيا (" + city.name + ") لتنال النور ما بين الجمعتين.";
                    int notifId = computeDeterministicNotificationId(y, m, d, SLOT_FRIDAY_KAHF);
                    candidates.add(new ScheduledPlanItem(
                        notifId,
                        atMs,
                        LibyaPrayerCalculator.formatDigits("تذكير بقراءة سورة الكهف", useArabicDigits),
                        LibyaPrayerCalculator.formatDigits(rawBody, useArabicDigits),
                        "friday_kahf",
                        null,
                        "prayer",
                        LibyaPrayerCalculator.formatDigits(alert12h, useArabicDigits)
                    ));
                }
            }
        }

        Collections.sort(candidates, (a, b) -> {
            int cmp = Long.compare(a.triggerAtMs, b.triggerAtMs);
            return cmp != 0 ? cmp : Integer.compare(a.id, b.id);
        });

        if (candidates.size() > MAX_SCHEDULED_NOTIFICATIONS) {
            return new ArrayList<>(candidates.subList(0, MAX_SCHEDULED_NOTIFICATIONS));
        }
        return candidates;
    }

    public static CityMeta parseCityMeta(String rawJson) {
        if (rawJson == null || rawJson.trim().isEmpty()) {
            return LibyaPrayerCalculator.DEFAULT_CITY;
        }
        try {
            JSONObject obj = new JSONObject(rawJson);
            String id = obj.optString("id", LibyaPrayerCalculator.DEFAULT_CITY.id);
            String name = obj.optString("name", LibyaPrayerCalculator.DEFAULT_CITY.name);
            double lat = obj.optDouble("lat", LibyaPrayerCalculator.DEFAULT_CITY.lat);
            double lng = obj.optDouble("lng", LibyaPrayerCalculator.DEFAULT_CITY.lng);
            return new CityMeta(id, name, lat, lng);
        } catch (Exception ignored) {
            return LibyaPrayerCalculator.DEFAULT_CITY;
        }
    }

    public static ReminderConfig parseReminderConfig(String rawJson) {
        Map<PrayerId, Boolean> prayerAlerts = new HashMap<>();
        prayerAlerts.put(PrayerId.FAJR, true);
        prayerAlerts.put(PrayerId.SUNRISE, false);
        prayerAlerts.put(PrayerId.DHUHR, true);
        prayerAlerts.put(PrayerId.ASR, true);
        prayerAlerts.put(PrayerId.MAGHRIB, true);
        prayerAlerts.put(PrayerId.ISHA, true);

        if (rawJson == null || rawJson.trim().isEmpty()) {
            return new ReminderConfig(
                LibyaPrayerCalculator.DEFAULT_CITY.id,
                false,
                true,
                prayerAlerts,
                false, "start", "09:30",
                false, "last_third", "03:00",
                false, true, true, "20:00", "07:30",
                true, true, 30, true, "11:00",
                Collections.emptyList()
            );
        }

        try {
            JSONObject obj = new JSONObject(rawJson);
            JSONObject alertsObj = obj.optJSONObject("prayerAlerts");
            if (alertsObj != null) {
                for (PrayerId pid : PrayerId.values()) {
                    if (alertsObj.has(pid.key)) {
                        prayerAlerts.put(pid, alertsObj.optBoolean(pid.key, false));
                    }
                }
            }

            List<CustomReminderEntry> customList = new ArrayList<>();
            JSONArray arr = obj.optJSONArray("customAdhkarReminders");
            if (arr != null) {
                Set<String> seenIds = new HashSet<>();
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    String id = item.optString("id", "").trim();
                    String chapterId = item.optString("chapterId", "").trim();
                    String timeHHMM = item.optString("timeHHMM", "").trim();
                    if (id.isEmpty() || chapterId.isEmpty() || timeHHMM.isEmpty() || seenIds.contains(id)) {
                        continue;
                    }
                    seenIds.add(id);
                    customList.add(new CustomReminderEntry(
                        id,
                        chapterId,
                        item.optString("chapterTitle", ""),
                        timeHHMM,
                        item.optBoolean("enabled", false),
                        item.optString("note", "")
                    ));
                }
            }

            return new ReminderConfig(
                obj.optString("cityId", LibyaPrayerCalculator.DEFAULT_CITY.id),
                obj.optBoolean("notificationsEnabled", false),
                obj.optBoolean("soundEnabled", true),
                prayerAlerts,
                obj.optBoolean("duhaEnabled", false),
                obj.optString("duhaMode", "start"),
                obj.optString("duhaCustomTime", "09:30"),
                obj.optBoolean("qiyamEnabled", false),
                obj.optString("qiyamMode", "last_third"),
                obj.optString("qiyamCustomTime", "03:00"),
                obj.optBoolean("whiteDaysEnabled", false),
                obj.optBoolean("whiteDaysNotifyEve", true),
                obj.optBoolean("whiteDaysNotifyDays", true),
                obj.optString("whiteDaysEveTime", "20:00"),
                obj.optString("whiteDaysMorningTime", "07:30"),
                obj.optBoolean("monThuFastingEnabled", true),
                obj.optBoolean("fridayDuaEnabled", true),
                obj.optInt("fridayDuaMinutesBeforeMaghrib", 30),
                obj.optBoolean("fridayKahfEnabled", true),
                obj.optString("fridayKahfTime", "11:00"),
                customList
            );
        } catch (Exception ignored) {
            return new ReminderConfig(
                LibyaPrayerCalculator.DEFAULT_CITY.id,
                false,
                true,
                prayerAlerts,
                false, "start", "09:30",
                false, "last_third", "03:00",
                false, true, true, "20:00", "07:30",
                true, true, 30, true, "11:00",
                Collections.emptyList()
            );
        }
    }

    public static boolean parseUseArabicDigits(String rawSettingsJson) {
        if (rawSettingsJson == null || rawSettingsJson.trim().isEmpty()) return false;
        try {
            JSONObject obj = new JSONObject(rawSettingsJson);
            return obj.optInt("digitsDefaultVersion", 0) == 2
                && obj.optBoolean("useArabicDigits", false);
        } catch (Exception ignored) {
            return false;
        }
    }

    public static String parseSettingsAccentHex(String rawSettingsJson) {
        if (rawSettingsJson == null || rawSettingsJson.trim().isEmpty()) return "#6B21A8";
        try {
            JSONObject obj = new JSONObject(rawSettingsJson);
            String accentId = obj.optString("accentColor", "purple");
            String mapped = ACCENT_HEX_BY_ID.get(accentId);
            return mapped != null ? mapped : "#6B21A8";
        } catch (Exception ignored) {
            return "#6B21A8";
        }
    }

    public static int parseAccentColorInt(String hex) {
        if (hex == null) return DEFAULT_ACCENT_COLOR;
        String clean = hex.trim();
        if (clean.startsWith("#")) clean = clean.substring(1);
        if (clean.length() != 6) return DEFAULT_ACCENT_COLOR;
        try {
            return Integer.parseInt(clean, 16) | 0xFF000000;
        } catch (NumberFormatException ignored) {
            return DEFAULT_ACCENT_COLOR;
        }
    }

    public static boolean isNotificationPermissionGranted(Context context) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    public static boolean canScheduleExactAlarms(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    public static void ensureChannels(Context context, String accentHex) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;

        // Remove obsolete @capacitor/local-notifications v1 channels
        try {
            nm.deleteNotificationChannel(LEGACY_CHANNEL_SOUND_ID);
            nm.deleteNotificationChannel(LEGACY_CHANNEL_SILENT_ID);
        } catch (Exception ignored) {
            // Safe ignore
        }

        int accentColor = parseAccentColorInt(accentHex);

        NotificationChannel existingSound = nm.getNotificationChannel(CHANNEL_SOUND_ID);
        if (existingSound == null) {
            NotificationChannel soundChannel = new NotificationChannel(
                CHANNEL_SOUND_ID,
                "تنبيهات أذكار الأوابين",
                NotificationManager.IMPORTANCE_HIGH
            );
            soundChannel.setDescription("إشعارات مواقيت الصلاة والأذكار اليومية وقيام الليل والأيام البيض");
            soundChannel.enableVibration(true);
            soundChannel.setVibrationPattern(new long[] { 0L, 180L, 120L, 220L });
            soundChannel.enableLights(true);
            soundChannel.setLightColor(accentColor);
            soundChannel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);

            Uri soundUri = Uri.parse(
                ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/" + R.raw.azkar_chime
            );
            AudioAttributes audioAttrs = new AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .build();
            soundChannel.setSound(soundUri, audioAttrs);
            nm.createNotificationChannel(soundChannel);
        }

        NotificationChannel existingSilent = nm.getNotificationChannel(CHANNEL_SILENT_ID);
        if (existingSilent == null) {
            NotificationChannel silentChannel = new NotificationChannel(
                CHANNEL_SILENT_ID,
                "تنبيهات صامتة — أذكار الأوابين",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            silentChannel.setDescription("إشعارات صامتة بدون صوت عند كتم نغمة التنبيهات");
            silentChannel.setSound(null, null);
            silentChannel.enableVibration(false);
            silentChannel.enableLights(false);
            silentChannel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(silentChannel);
        }
    }

    private static PendingIntent buildAlarmPendingIntent(
        Context context,
        ScheduledPlanItem item,
        boolean soundEnabled,
        int accentColor,
        boolean isTest
    ) {
        Intent intent = new Intent(context, AzkarAlarmReceiver.class);
        intent.setAction(ACTION_ALARM);
        intent.putExtra(EXTRA_ID, item.id);
        intent.putExtra(EXTRA_TITLE, item.title);
        intent.putExtra(EXTRA_BODY, item.body);
        intent.putExtra(EXTRA_KIND, item.kind);
        if (item.chapterId != null) {
            intent.putExtra(EXTRA_CHAPTER_ID, item.chapterId);
        }
        if (item.tab != null) {
            intent.putExtra(EXTRA_TAB, item.tab);
        }
        if (item.timeLabel != null) {
            intent.putExtra(EXTRA_TIME_LABEL, item.timeLabel);
        }
        intent.putExtra(EXTRA_SCHEDULED_AT_MS, item.triggerAtMs);
        intent.putExtra(EXTRA_SOUND_ENABLED, soundEnabled);
        intent.putExtra(EXTRA_ACCENT_COLOR, accentColor);
        intent.putExtra(EXTRA_IS_TEST, isTest);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, item.id, intent, flags);
    }

    private static void cancelSingleAlarmId(Context context, AlarmManager am, int alarmId) {
        if (am == null) return;
        Intent intent = new Intent(context, AzkarAlarmReceiver.class);
        intent.setAction(ACTION_ALARM);
        int flags = PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent existing = PendingIntent.getBroadcast(context, alarmId, intent, flags);
        if (existing != null) {
            am.cancel(existing);
            existing.cancel();
        }
    }

    @SuppressLint("MissingPermission")
    private static boolean scheduleAlarmCompat(AlarmManager am, boolean allowExact, long triggerAtMs, PendingIntent pi) {
        if (allowExact) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                return true;
            } catch (SecurityException ignored) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
                return false;
            }
        }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        return false;
    }

    public static synchronized SyncResult syncFromPreferences(Context context) {
        Context appCtx = context.getApplicationContext();
        SharedPreferences capPrefs = appCtx.getSharedPreferences(PREFS_CAPACITOR, Context.MODE_PRIVATE);
        SharedPreferences schedPrefs = appCtx.getSharedPreferences(PREFS_SCHEDULED_IDS, Context.MODE_PRIVATE);

        String rawReminders = capPrefs.getString(KEY_REMINDERS, null);
        String rawCityMeta = capPrefs.getString(KEY_CITY_META, null);
        String rawSettings = capPrefs.getString(KEY_SETTINGS, null);

        ReminderConfig config = parseReminderConfig(rawReminders);
        CityMeta city = parseCityMeta(rawCityMeta);
        boolean useArabicDigits = parseUseArabicDigits(rawSettings);
        String accentHex = parseSettingsAccentHex(rawSettings);
        int accentColor = parseAccentColorInt(accentHex);

        boolean permGranted = isNotificationPermissionGranted(appCtx);
        boolean exactGranted = canScheduleExactAlarms(appCtx);

        AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            return new SyncResult(false, 0, permGranted, exactGranted, false, false, "AlarmManager unavailable");
        }

        Set<String> prevIdsRaw = schedPrefs.getStringSet(PREF_KEY_IDS_SET, Collections.emptySet());
        Set<Integer> previousIds = new HashSet<>();
        if (prevIdsRaw != null) {
            for (String s : prevIdsRaw) {
                try {
                    previousIds.add(Integer.parseInt(s));
                } catch (NumberFormatException ignored) {
                    // Ignore malformed ID
                }
            }
        }

        if (!config.notificationsEnabled || !permGranted) {
            for (int oldId : previousIds) {
                cancelSingleAlarmId(appCtx, am, oldId);
            }
            schedPrefs.edit()
                .putStringSet(PREF_KEY_IDS_SET, Collections.emptySet())
                .putInt(PREF_KEY_SCHEDULED_COUNT, 0)
                .putBoolean(PREF_KEY_USED_EXACT, false)
                .putLong(PREF_KEY_LAST_SYNC_MS, System.currentTimeMillis())
                .apply();
            AzkarMaintenanceWorker.cancelPeriodicMaintenance(appCtx);
            return new SyncResult(true, 0, permGranted, exactGranted, false, false, null);
        }

        try {
            ensureChannels(appCtx, accentHex);

            List<ScheduledPlanItem> plan = buildPlan(
                city,
                config,
                useArabicDigits,
                System.currentTimeMillis(),
                HijriDateProvider.androidIcuProvider()
            );

            Set<Integer> nextIds = new HashSet<>();
            for (ScheduledPlanItem item : plan) {
                nextIds.add(item.id);
            }

            // Cancel previously scheduled alarms no longer in the plan
            for (int oldId : previousIds) {
                if (!nextIds.contains(oldId)) {
                    cancelSingleAlarmId(appCtx, am, oldId);
                }
            }

            boolean usedExactAll = exactGranted && !plan.isEmpty();
            for (ScheduledPlanItem item : plan) {
                PendingIntent pi = buildAlarmPendingIntent(
                    appCtx,
                    item,
                    config.soundEnabled,
                    accentColor,
                    false
                );
                boolean itemUsedExact = scheduleAlarmCompat(am, exactGranted, item.triggerAtMs, pi);
                if (!itemUsedExact) {
                    usedExactAll = false;
                }
            }

            Set<String> nextIdsStr = new HashSet<>();
            for (int id : nextIds) {
                nextIdsStr.add(String.valueOf(id));
            }
            schedPrefs.edit()
                .putStringSet(PREF_KEY_IDS_SET, nextIdsStr)
                .putInt(PREF_KEY_SCHEDULED_COUNT, plan.size())
                .putBoolean(PREF_KEY_USED_EXACT, usedExactAll)
                .putLong(PREF_KEY_LAST_SYNC_MS, System.currentTimeMillis())
                .apply();

            boolean workEnqueued = AzkarMaintenanceWorker.ensurePeriodicMaintenance(appCtx);
            return new SyncResult(true, plan.size(), permGranted, exactGranted, usedExactAll, workEnqueued, null);
        } catch (Exception ex) {
            return new SyncResult(false, 0, permGranted, exactGranted, false, false, ex.getMessage());
        }
    }

    public static synchronized void cancelAll(Context context) {
        Context appCtx = context.getApplicationContext();
        AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences schedPrefs = appCtx.getSharedPreferences(PREFS_SCHEDULED_IDS, Context.MODE_PRIVATE);
        Set<String> prevIdsRaw = schedPrefs.getStringSet(PREF_KEY_IDS_SET, Collections.emptySet());
        if (am != null && prevIdsRaw != null) {
            for (String s : prevIdsRaw) {
                try {
                    cancelSingleAlarmId(appCtx, am, Integer.parseInt(s));
                } catch (NumberFormatException ignored) {
                    // Ignore malformed ID
                }
            }
            cancelSingleAlarmId(appCtx, am, TEST_NOTIFICATION_ID);
        }
        schedPrefs.edit()
            .putStringSet(PREF_KEY_IDS_SET, Collections.emptySet())
            .putInt(PREF_KEY_SCHEDULED_COUNT, 0)
            .putBoolean(PREF_KEY_USED_EXACT, false)
            .apply();
        AzkarMaintenanceWorker.cancelPeriodicMaintenance(appCtx);
    }

    public static boolean scheduleTestNotification(
        Context context,
        String title,
        String body,
        boolean soundEnabled,
        String accentHex
    ) {
        Context appCtx = context.getApplicationContext();
        if (!isNotificationPermissionGranted(appCtx)) {
            return false;
        }
        AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;

        try {
            ensureChannels(appCtx, accentHex);
            cancelSingleAlarmId(appCtx, am, TEST_NOTIFICATION_ID);

            long atMs = System.currentTimeMillis() + TimeUnit.MILLISECONDS.toMillis(1500);
            ScheduledPlanItem testItem = new ScheduledPlanItem(
                TEST_NOTIFICATION_ID,
                atMs,
                title,
                body,
                "test",
                null,
                "azkar",
                ""
            );
            int accentColor = parseAccentColorInt(accentHex);
            PendingIntent pi = buildAlarmPendingIntent(appCtx, testItem, soundEnabled, accentColor, true);
            scheduleAlarmCompat(am, canScheduleExactAlarms(appCtx), atMs, pi);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }
}
