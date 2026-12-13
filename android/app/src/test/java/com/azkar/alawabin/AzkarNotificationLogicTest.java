package com.azkar.alawabin;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import com.azkar.alawabin.notifications.AzkarAlarmReceiver;
import com.azkar.alawabin.notifications.AzkarNotificationScheduler;
import com.azkar.alawabin.notifications.AzkarNotificationScheduler.CustomReminderEntry;
import com.azkar.alawabin.notifications.AzkarNotificationScheduler.ReminderConfig;
import com.azkar.alawabin.notifications.AzkarNotificationScheduler.ScheduledPlanItem;
import com.azkar.alawabin.notifications.HijriDateProvider;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.PrayerId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.Test;

/**
 * Verifies deterministic ID generation, unsigned masking & Linear Probing slot allocation,
 * rolling 7-day idempotent planning, future-only filtering, and stale delivery threshold.
 */
public class AzkarNotificationLogicTest {

    @Test
    public void deterministicHashesAndDailyIdsStayBoundedAndNonNegative() {
        int h1 = AzkarNotificationScheduler.stableStringHash32("preset-morning");
        int h2 = AzkarNotificationScheduler.stableStringHash32("preset-morning");
        assertEquals(h1, h2);

        int idA = AzkarNotificationScheduler.computeDeterministicNotificationId(2026, 12, 13, 1);
        int idB = AzkarNotificationScheduler.computeDeterministicNotificationId(2026, 12, 14, 1);
        assertTrue(idA >= 1_000_000 && idA < 2_000_000);
        assertNotEquals(idA, idB);
    }

    @Test
    public void linearProbingHandlesCollisionsAndNegativeHashesWithinRange100To999() {
        Set<Integer> used = new HashSet<>();
        int slot1 = AzkarNotificationScheduler.allocateCustomReminderSlot("custom-alpha", used);
        assertTrue(slot1 >= 100 && slot1 <= 999);

        // Collision on identical ID must linearly probe next open slot
        int slot2 = AzkarNotificationScheduler.allocateCustomReminderSlot("custom-alpha", used);
        assertNotEquals(slot1, slot2);
        assertEquals(100 + ((slot1 - 100 + 1) % 900), slot2);

        // String whose hash == Integer.MIN_VALUE / negative values must stay safe via (& 0x7fffffff)
        String negativeHashString = "polygenelubricants";
        assertEquals(Integer.MIN_VALUE, AzkarNotificationScheduler.stableStringHash32(negativeHashString));
        int minIntSlot = AzkarNotificationScheduler.allocateCustomReminderSlot(negativeHashString, new HashSet<>());
        assertTrue(minIntSlot >= 100 && minIntSlot <= 999);
    }

    @Test
    public void rollingPlanExcludesPastTimestampsDeduplicatesIdsAndRespectsCap() {
        long nowMs = ZonedDateTime.parse("2026-06-21T11:30:00+02:00").toInstant().toEpochMilli();
        Map<PrayerId, Boolean> prayerAlerts = new HashMap<>();
        for (PrayerId pid : PrayerId.values()) {
            prayerAlerts.put(pid, true);
        }

        List<CustomReminderEntry> custom = new ArrayList<>();
        for (int i = 0; i < 18; i++) {
            String hhmm = String.format("%02d:15", (i % 12) + 8);
            custom.add(new CustomReminderEntry("custom-" + i, "dn-2-morning", "أذكار الصباح", hhmm, true, ""));
        }

        ReminderConfig config = new ReminderConfig(
            "tripoli",
            true,
            true,
            prayerAlerts,
            true, "start", "09:30",
            true, "last_third", "03:00",
            true, true, true, "20:00", "07:30",
            true, true, 30, true, "11:00",
            custom
        );

        List<ScheduledPlanItem> plan1 = AzkarNotificationScheduler.buildPlan(
            LibyaPrayerCalculator.DEFAULT_CITY,
            config,
            false,
            nowMs,
            HijriDateProvider.jvmHijrahProvider()
        );

        assertTrue(plan1.size() > 20);
        assertTrue(plan1.size() <= AzkarNotificationScheduler.MAX_SCHEDULED_NOTIFICATIONS);

        Set<Integer> seenIds = new HashSet<>();
        for (int i = 0; i < plan1.size(); i++) {
            ScheduledPlanItem item = plan1.get(i);
            assertTrue("Past time scheduled unexpectedly", item.triggerAtMs > nowMs + AzkarNotificationScheduler.FUTURE_CUTOFF_MS);
            assertTrue("Duplicate ID found: " + item.id, seenIds.add(item.id));
            if (i > 0) {
                assertTrue("Plan not sorted chronologically", item.triggerAtMs >= plan1.get(i - 1).triggerAtMs);
            }
        }

        // Idempotent across consecutive calls
        List<ScheduledPlanItem> plan2 = AzkarNotificationScheduler.buildPlan(
            LibyaPrayerCalculator.DEFAULT_CITY,
            config,
            false,
            nowMs,
            HijriDateProvider.jvmHijrahProvider()
        );
        assertEquals(plan1.size(), plan2.size());
        for (int i = 0; i < plan1.size(); i++) {
            assertEquals(plan1.get(i).id, plan2.get(i).id);
            assertEquals(plan1.get(i).triggerAtMs, plan2.get(i).triggerAtMs);
        }
    }

    @Test
    public void alarmStalenessEnforces20MinuteWindow() {
        long base = 1_700_000_000_000L;
        assertFalse(AzkarAlarmReceiver.isAlarmStale(base, base));
        assertFalse(AzkarAlarmReceiver.isAlarmStale(base, base + 19L * 60_000L + 59_000L));
        assertFalse(AzkarAlarmReceiver.isAlarmStale(base, base + AzkarAlarmReceiver.STALE_WINDOW_MS));
        assertTrue(AzkarAlarmReceiver.isAlarmStale(base, base + AzkarAlarmReceiver.STALE_WINDOW_MS + 1L));
        assertTrue(AzkarAlarmReceiver.isAlarmStale(base, base + 60L * 60_000L));
    }
}
