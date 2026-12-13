import { describe, expect, it } from 'vitest';
import { getDefaultReminders } from '../../storage/validators';
import {
  allocateCustomReminderSlot,
  buildScheduledNotificationPlan,
  CHANNEL_SILENT_ID,
  CHANNEL_SOUND_ID,
  computeDeterministicNotificationId,
  CUSTOM_SLOT_BASE,
  CUSTOM_SLOT_RANGE,
  isAlarmStale,
  MAX_SCHEDULED_NOTIFICATIONS,
  ROLLING_DAYS,
  stableStringHash32,
} from '../notificationPlanner';

describe('notificationPlanner — deterministic IDs, collision safety & 7-day idempotent planning', () => {
  it('computes deterministic Java-compatible 32-bit hashes and collision-free daily IDs', () => {
    expect(CHANNEL_SOUND_ID).toBe('azkar_reminders_sound_v2');
    expect(CHANNEL_SILENT_ID).toBe('azkar_reminders_silent_v2');
    expect(ROLLING_DAYS).toBe(7);

    // Deterministic across invocations
    expect(stableStringHash32('preset-morning')).toBe(stableStringHash32('preset-morning'));
    expect(computeDeterministicNotificationId(2026, 12, 13, 1)).toBe(
      computeDeterministicNotificationId(2026, 12, 13, 1)
    );
    expect(computeDeterministicNotificationId(2026, 12, 13, 1)).not.toBe(
      computeDeterministicNotificationId(2026, 12, 14, 1)
    );
  });

  it('allocates custom dhikr slots strictly within [100..999] with Linear Probing on collision', () => {
    const used = new Set<number>();
    const first = allocateCustomReminderSlot('custom-alpha', used);
    expect(first).toBeGreaterThanOrEqual(CUSTOM_SLOT_BASE);
    expect(first).toBeLessThan(CUSTOM_SLOT_BASE + CUSTOM_SLOT_RANGE);

    // Force same ID collision -> must linearly probe next open slot without throwing or repeating
    const second = allocateCustomReminderSlot('custom-alpha', used);
    expect(second).not.toBe(first);
    expect(second).toBe(
      CUSTOM_SLOT_BASE + (((first - CUSTOM_SLOT_BASE) + 1) % CUSTOM_SLOT_RANGE)
    );

    // String hashing to signed 32-bit INT_MIN (-2147483648) must map safely via (& 0x7fffffff)
    const negInput = 'polygenelubricants';
    expect(stableStringHash32(negInput)).toBe(-2147483648);
    const negSlot = allocateCustomReminderSlot(negInput, new Set<number>());
    expect(negSlot).toBeGreaterThanOrEqual(CUSTOM_SLOT_BASE);
    expect(negSlot).toBeLessThan(CUSTOM_SLOT_BASE + CUSTOM_SLOT_RANGE);
  });

  it('excludes past timestamps (<= now + 15s), sorts chronologically, caps at 120, and never duplicates IDs', () => {
    const baseReminders = getDefaultReminders();
    const now = new Date('2026-06-21T11:30:00+02:00');
    const customList = Array.from({ length: 18 }, (_, i) => ({
      id: `custom-${i}`,
      chapterId: 'dn-2-morning',
      timeHHMM: `${String((i % 12) + 8).padStart(2, '0')}:15`,
      enabled: true,
    }));

    const plan = buildScheduledNotificationPlan(
      {
        ...baseReminders,
        notificationsEnabled: true,
        duhaEnabled: true,
        qiyamEnabled: true,
        whiteDaysEnabled: true,
        customAdhkarReminders: customList,
      },
      now,
      false
    );

    expect(plan.length).toBeGreaterThan(20);
    expect(plan.length).toBeLessThanOrEqual(MAX_SCHEDULED_NOTIFICATIONS);

    const seenIds = new Set<number>();
    for (let i = 0; i < plan.length; i++) {
      const item = plan[i];
      expect(item.at.getTime()).toBeGreaterThan(now.getTime() + 15_000);
      expect(seenIds.has(item.id)).toBe(false);
      seenIds.add(item.id);
      if (i > 0) {
        expect(item.at.getTime()).toBeGreaterThanOrEqual(plan[i - 1].at.getTime());
      }
    }

    // Idempotent: calling twice produces identical IDs and timestamps
    const secondPlan = buildScheduledNotificationPlan(
      {
        ...baseReminders,
        notificationsEnabled: true,
        duhaEnabled: true,
        qiyamEnabled: true,
        whiteDaysEnabled: true,
        customAdhkarReminders: customList,
      },
      now,
      false
    );
    expect(secondPlan.map((p) => ({ id: p.id, ms: p.at.getTime() }))).toEqual(
      plan.map((p) => ({ id: p.id, ms: p.at.getTime() }))
    );

    // Disabled master switch returns empty list
    expect(
      buildScheduledNotificationPlan({ ...baseReminders, notificationsEnabled: false }, now)
    ).toEqual([]);
  });

  it('enforces the 20-minute stale alarm window accurately', () => {
    const scheduled = 1_700_000_000_000;
    expect(isAlarmStale(scheduled, scheduled)).toBe(false);
    expect(isAlarmStale(scheduled, scheduled + 19 * 60_000)).toBe(false);
    expect(isAlarmStale(scheduled, scheduled + 20 * 60_000)).toBe(false);
    expect(isAlarmStale(scheduled, scheduled + 20 * 60_000 + 1)).toBe(true);
    expect(isAlarmStale(scheduled, scheduled + 60 * 60_000)).toBe(true);
  });
});
