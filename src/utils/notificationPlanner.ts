import { HISN_CHAPTER_BY_ID } from '../data/azkarData';
import {
  calculateLibyaDailyPrayers,
  calculateLibyaDuhaSchedule,
  calculateLibyaQiyamSchedule,
  formatMinutesTo12h,
  getLibyaDateParts,
  getLibyaWeekdayIndex,
  getLibyaWhiteDaysInfo,
  LIBYA_UTC_OFFSET,
  libyaMinutesToDate,
  minutesToHHMM,
  parseHHMMToMinutes,
  type PrayerId,
} from './libyaTime';
import { formatDigits } from './themeAndDigits';

export interface NotificationExtra {
  kind: string;
  chapterId?: string;
  tab?: 'prayer' | 'azkar';
}

export interface ScheduledNotificationPlanItem {
  id: number;
  title: string;
  body: string;
  at: Date;
  extra: NotificationExtra;
}

export interface CustomAdhkarScheduleItem {
  id: string;
  chapterId: string;
  timeHHMM: string;
  enabled: boolean;
  note?: string;
}

export interface ReminderScheduleInput {
  cityId: string;
  notificationsEnabled: boolean;
  prayerAlerts: Record<PrayerId, boolean>;
  duhaEnabled: boolean;
  duhaMode: 'start' | 'best' | 'before_end_30' | 'custom';
  duhaCustomTime: string;
  qiyamEnabled: boolean;
  qiyamMode: 'last_third' | 'before_fajr_60' | 'before_fajr_30' | 'custom';
  qiyamCustomTime: string;
  whiteDaysEnabled: boolean;
  whiteDaysNotifyEve: boolean;
  whiteDaysNotifyDays: boolean;
  whiteDaysEveTime: string;
  whiteDaysMorningTime: string;
  monThuFastingEnabled: boolean;
  fridayDuaEnabled: boolean;
  fridayDuaMinutesBeforeMaghrib: number;
  fridayKahfEnabled: boolean;
  fridayKahfTime: string;
  customAdhkarReminders: CustomAdhkarScheduleItem[];
  soundEnabled: boolean;
}

export const CHANNEL_SOUND_ID = 'azkar_reminders_sound_v2';
export const CHANNEL_SILENT_ID = 'azkar_reminders_silent_v2';
export const LEGACY_CHANNEL_SOUND_ID = 'azkar_reminders_sound';
export const LEGACY_CHANNEL_SILENT_ID = 'azkar_reminders_silent';

export const TEST_NOTIFICATION_ID = 99001;
export const ROLLING_DAYS = 7;
export const MAX_SCHEDULED_NOTIFICATIONS = 120;
export const FUTURE_CUTOFF_MS = 15_000;
export const STALE_ALARM_WINDOW_MS = 20 * 60 * 1000;

export const SLOT_PRAYER_MAP: Readonly<Record<PrayerId, number>> = {
  fajr: 1,
  sunrise: 2,
  dhuhr: 3,
  asr: 4,
  maghrib: 5,
  isha: 6,
};
export const SLOT_DUHA = 10;
export const SLOT_QIYAM = 20;
export const SLOT_WHITE_DAYS_EVE = 30;
export const SLOT_WHITE_DAYS_DAY = 31;
export const SLOT_MON_THU_FASTING = 40;
export const SLOT_FRIDAY_DUA = 50;
export const SLOT_FRIDAY_KAHF = 51;
export const CUSTOM_SLOT_BASE = 100;
export const CUSTOM_SLOT_RANGE = 900; // [100..999]

/**
 * Deterministic 32-bit string hash matching Java String hash:
 * hash = 31 * hash + charCodeAt(i) (signed 32-bit arithmetic).
 */
export function stableStringHash32(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (Math.imul(31, hash) + value.charCodeAt(i)) | 0;
  }
  return hash;
}

/**
 * Computes a deterministic, collision-free notification ID scoped by calendar day and reminder slot:
 * 1_000_000 + (epochDay mod 1000) * 1000 + slotCode
 */
export function computeDeterministicNotificationId(
  year: number,
  month: number,
  day: number,
  slotCode: number
): number {
  const epochDay = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  const dayBucket = ((epochDay % 1000) + 1000) % 1000;
  const safeSlot = ((Math.trunc(slotCode) % 1000) + 1000) % 1000;
  return 1_000_000 + dayBucket * 1000 + safeSlot;
}

/**
 * Allocates a custom dhikr slot in [100..999] using unsigned modulo (hash & 0x7fffffff) % 900
 * with deterministic Linear Probing on collision.
 */
export function allocateCustomReminderSlot(
  reminderId: string,
  usedSlots: Set<number>
): number {
  const baseOffset = (stableStringHash32(reminderId) & 0x7fffffff) % CUSTOM_SLOT_RANGE;
  for (let probe = 0; probe < CUSTOM_SLOT_RANGE; probe++) {
    const candidate = CUSTOM_SLOT_BASE + ((baseOffset + probe) % CUSTOM_SLOT_RANGE);
    if (!usedSlots.has(candidate)) {
      usedSlots.add(candidate);
      return candidate;
    }
  }
  return -1;
}

/**
 * Mirrors AzkarAlarmReceiver.isAlarmStale(scheduledAtMs, nowMs).
 */
export function isAlarmStale(scheduledAtMs: number, nowMs: number = Date.now()): boolean {
  return scheduledAtMs > 0 && nowMs - scheduledAtMs > STALE_ALARM_WINDOW_MS;
}

/**
 * Pure planner mirroring AzkarNotificationScheduler.buildPlan for the next 7 days in Libya time.
 */
export function buildScheduledNotificationPlan(
  reminders: ReminderScheduleInput,
  now: Date = new Date(),
  useArabicDigits = false
): ScheduledNotificationPlanItem[] {
  if (!reminders.notificationsEnabled) {
    return [];
  }

  const todayParts = getLibyaDateParts(now);
  const cutoffMs = now.getTime() + FUTURE_CUTOFF_MS;
  const candidates: ScheduledNotificationPlanItem[] = [];

  const sortedCustom = [...reminders.customAdhkarReminders].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  );

  const addCandidate = (
    id: number,
    at: Date,
    rawTitle: string,
    rawBody: string,
    extra: NotificationExtra
  ) => {
    if (id <= 0 || !Number.isFinite(at.getTime()) || at.getTime() <= cutoffMs) return;
    candidates.push({
      id,
      at,
      title: formatDigits(rawTitle, useArabicDigits),
      body: formatDigits(rawBody, useArabicDigits),
      extra,
    });
  };

  for (let dayOffset = 0; dayOffset < ROLLING_DAYS; dayOffset++) {
    const dayMiddayAnchor = new Date(
      Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day + dayOffset, 10, 0, 0)
    );
    const dParts = getLibyaDateParts(dayMiddayAnchor);
    const weekdayIdx = getLibyaWeekdayIndex(dayMiddayAnchor);
    const prayersSchedule = calculateLibyaDailyPrayers(reminders.cityId, dayMiddayAnchor);

    // 1. 6 Daily Prayer Times
    for (const prayer of prayersSchedule.prayers) {
      if (!reminders.prayerAlerts[prayer.id]) continue;
      const notifId = computeDeterministicNotificationId(
        dParts.year,
        dParts.month,
        dParts.day,
        SLOT_PRAYER_MAP[prayer.id]
      );
      addCandidate(
        notifId,
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, prayer.minutes),
        `حان الآن موعد ${prayer.name}`,
        `دخل وقت ${prayer.name} بتوقيت ليبيا (${prayersSchedule.city.name}) الساعة ${prayer.time12h}.`,
        { kind: 'prayer', tab: 'prayer' }
      );
    }

    // 2. Duha Prayer Reminder
    if (reminders.duhaEnabled) {
      const duha = calculateLibyaDuhaSchedule(reminders.cityId, dayMiddayAnchor);
      let targetMin = duha.startMinutes;
      if (reminders.duhaMode === 'best') {
        targetMin = duha.bestMinutes;
      } else if (reminders.duhaMode === 'before_end_30') {
        targetMin = Math.max(duha.startMinutes, duha.endMinutes - 30);
      } else if (reminders.duhaMode === 'custom') {
        targetMin = parseHHMMToMinutes(reminders.duhaCustomTime || '09:30');
      }
      const time12h = formatMinutesTo12h(targetMin);
      const notifId = computeDeterministicNotificationId(
        dParts.year,
        dParts.month,
        dParts.day,
        SLOT_DUHA
      );
      addCandidate(
        notifId,
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
        'حان وقت صلاة الضحى',
        `دخل وقت منبّه صلاة الضحى بتوقيت ليبيا (${duha.city.name}) الساعة ${time12h}. يستمر وقت الضحى حتى ${duha.endLabel} (قبل الظهر بـ 10 دقائق).`,
        { kind: 'duha', tab: 'prayer' }
      );
    }

    // 3. Qiyam al-Layl Reminder (predawn window at 00:05 Libya time)
    if (reminders.qiyamEnabled) {
      const predawnAnchor = new Date(
        Date.UTC(dParts.year, dParts.month - 1, dParts.day, -LIBYA_UTC_OFFSET, 5, 0)
      );
      const qiyam = calculateLibyaQiyamSchedule(reminders.cityId, predawnAnchor);
      let resolvedHHMM = qiyam.lastThirdHHMM;
      if (reminders.qiyamMode === 'before_fajr_60') {
        resolvedHHMM = minutesToHHMM(qiyam.fajrMinutes - 60);
      } else if (reminders.qiyamMode === 'before_fajr_30') {
        resolvedHHMM = minutesToHHMM(qiyam.fajrMinutes - 30);
      } else if (reminders.qiyamMode === 'custom') {
        resolvedHHMM = reminders.qiyamCustomTime || '03:00';
      }
      const targetMin = parseHHMMToMinutes(resolvedHHMM);
      const notifId = computeDeterministicNotificationId(
        dParts.year,
        dParts.month,
        dParts.day,
        SLOT_QIYAM
      );
      addCandidate(
        notifId,
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
        'حان وقت قيام الليل',
        `دخل وقت منبّه قيام الليل بتوقيت ليبيا (${qiyam.city.name}). يُستحب الدعاء والاستغفار وصلاة الوتر قبل الفجر (${qiyam.fajrLabel}).`,
        { kind: 'qiyam', tab: 'prayer' }
      );
    }

    // 4. White Days (12th night eve & 13/14/15 mornings)
    if (reminders.whiteDaysEnabled) {
      const whiteInfo = getLibyaWhiteDaysInfo(dayMiddayAnchor);
      if (reminders.whiteDaysNotifyEve && whiteInfo.isTodayEveOfWhiteDays) {
        const eveMin = parseHHMMToMinutes(reminders.whiteDaysEveTime);
        const notifId = computeDeterministicNotificationId(
          dParts.year,
          dParts.month,
          dParts.day,
          SLOT_WHITE_DAYS_EVE
        );
        addCandidate(
          notifId,
          libyaMinutesToDate(dParts.year, dParts.month, dParts.day, eveMin),
          'تذكير بصيام الأيام البيض غداً',
          `غداً يبدأ أول الأيام البيض (13، 14، 15 من ${whiteInfo.monthNameAr}). لا تنسَ تبييت نية الصيام الليلة.`,
          { kind: 'white_days', tab: 'prayer' }
        );
      }
      if (reminders.whiteDaysNotifyDays && whiteInfo.isTodayWhiteDay) {
        const morningMin = parseHHMMToMinutes(reminders.whiteDaysMorningTime);
        const notifId = computeDeterministicNotificationId(
          dParts.year,
          dParts.month,
          dParts.day,
          SLOT_WHITE_DAYS_DAY
        );
        addCandidate(
          notifId,
          libyaMinutesToDate(dParts.year, dParts.month, dParts.day, morningMin),
          whiteInfo.headline,
          `اليوم هو ${whiteInfo.todayHijri.day} من ${whiteInfo.todayHijri.monthNameAr} بتوقيت ليبيا. صيام ثلاثة أيام من كل شهر كصيام الدهر.`,
          { kind: 'white_days', tab: 'prayer' }
        );
      }
    }

    // 5. Custom Daily Adhkar Reminders
    const usedCustomSlots = new Set<number>();
    for (const item of sortedCustom) {
      if (!item.enabled) continue;
      const chapter = HISN_CHAPTER_BY_ID[item.chapterId];
      if (!chapter) continue;
      const slot = allocateCustomReminderSlot(item.id, usedCustomSlots);
      if (slot < 0) continue;

      const targetMin = parseHHMMToMinutes(item.timeHHMM);
      const time12h = formatMinutesTo12h(targetMin);
      const notifId = computeDeterministicNotificationId(dParts.year, dParts.month, dParts.day, slot);
      addCandidate(
        notifId,
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
        `حان موعد ${chapter.title}`,
        item.note
          ? `${item.note} — تذكير يومي مجدول في «أذكار الأوابين» الساعة ${time12h} بتوقيت ليبيا.`
          : `تذكير يومي مجدول لقراءة ${chapter.title} الساعة ${time12h} بتوقيت ليبيا.`,
        { kind: 'custom_dhikr', chapterId: chapter.id, tab: 'azkar' }
      );
    }

    // 6. Sunday & Wednesday Mon/Thu Fasting Reminder (10 minutes before Isha)
    if (reminders.monThuFastingEnabled && (weekdayIdx === 0 || weekdayIdx === 3)) {
      const ishaEntry = prayersSchedule.prayers.find((p) => p.id === 'isha');
      if (ishaEntry) {
        const targetMin = (ishaEntry.minutes - 10 + 1440) % 1440;
        const fastingDayName = weekdayIdx === 0 ? 'الاثنين' : 'الخميس';
        const notifId = computeDeterministicNotificationId(
          dParts.year,
          dParts.month,
          dParts.day,
          SLOT_MON_THU_FASTING
        );
        addCandidate(
          notifId,
          libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
          `تذكير بصيام يوم ${fastingDayName} غداً`,
          `تبقّى 10 دقائق على صلاة العشاء (${ishaEntry.time12h}) في ${prayersSchedule.city.name} بتوقيت ليبيا. لا تنسَ تبييت نية صيام يوم ${fastingDayName} اغتناماً لسنة النبي ﷺ.`,
          { kind: 'mon_thu_fasting', tab: 'prayer' }
        );
      }
    }

    // 7. Friday Last-Hour Dua Reminder (Before Maghrib)
    if (reminders.fridayDuaEnabled && weekdayIdx === 5) {
      const maghribEntry = prayersSchedule.prayers.find((p) => p.id === 'maghrib');
      if (maghribEntry) {
        const leadMins = reminders.fridayDuaMinutesBeforeMaghrib || 30;
        const targetMin = (maghribEntry.minutes - leadMins + 1440) % 1440;
        const notifId = computeDeterministicNotificationId(
          dParts.year,
          dParts.month,
          dParts.day,
          SLOT_FRIDAY_DUA
        );
        addCandidate(
          notifId,
          libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
          'ساعة الاستجابة قبل مغرب الجمعة',
          `تبقّى ${leadMins} دقيقة على صلاة المغرب (${maghribEntry.time12h}) بتوقيت ليبيا (${prayersSchedule.city.name}). هذا وقت يُرجى فيه استجابة الدعاء، فأكثر من الدعاء والذكر والتوبة.`,
          { kind: 'friday_dua', chapterId: 'ts-6-istighfar-tawbah', tab: 'azkar' }
        );
      }
    }

    // 8. Friday Surah Al-Kahf Reminder
    if (reminders.fridayKahfEnabled && weekdayIdx === 5) {
      const kahfHHMM = reminders.fridayKahfTime || '11:00';
      const targetMin = parseHHMMToMinutes(kahfHHMM);
      const alertTime12h = formatMinutesTo12h(targetMin);
      const notifId = computeDeterministicNotificationId(
        dParts.year,
        dParts.month,
        dParts.day,
        SLOT_FRIDAY_KAHF
      );
      addCandidate(
        notifId,
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
        'تذكير بقراءة سورة الكهف',
        `جمعة مباركة! حان موعد التذكير الأسبوعي بقراءة سورة الكهف الساعة ${alertTime12h} بتوقيت ليبيا (${prayersSchedule.city.name}) لتنال النور ما بين الجمعتين.`,
        { kind: 'friday_kahf', tab: 'prayer' }
      );
    }
  }

  candidates.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
  return candidates.slice(0, MAX_SCHEDULED_NOTIFICATIONS);
}
