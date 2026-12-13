import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import { HISN_CHAPTER_BY_ID } from '../data/azkarData';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from './alarmAudio';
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

export type NotificationPermStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ExactAlarmStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';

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

export const CHANNEL_SOUND_ID = 'azkar_reminders_sound';
export const CHANNEL_SILENT_ID = 'azkar_reminders_silent';
export const SCHEDULED_ID_BASE = 10000;
export const SCHEDULED_ID_MAX = 90000;
export const TEST_NOTIFICATION_ID = 99001;
export const ROLLING_DAYS = 7;
export const MAX_SCHEDULED_NOTIFICATIONS = 120;

let syncQueue: Promise<unknown> = Promise.resolve();

function enqueueOperation<T>(op: () => Promise<T>): Promise<T> {
  const next = syncQueue.then(op, op);
  syncQueue = next.catch(() => {});
  return next;
}

function mapCapacitorPermission(state: string | undefined): NotificationPermStatus {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  if (state === 'prompt' || state === 'prompt-with-rationale') return 'prompt';
  return 'prompt';
}

function mapBrowserPermission(perm: NotificationPermission | 'unsupported'): NotificationPermStatus {
  if (perm === 'granted') return 'granted';
  if (perm === 'denied') return 'denied';
  if (perm === 'default') return 'prompt';
  return 'unsupported';
}

function mapExactSetting(state: string | undefined): ExactAlarmStatus {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  if (state === 'prompt' || state === 'prompt-with-rationale') return 'prompt';
  return 'unsupported';
}

/**
 * يبني خطة إشعارات مجدولة للأيام السبعة القادمة بتوقيت ليبيا لجميع التذكيرات المفعّلة.
 */
export function buildScheduledNotificationPlan(
  reminders: ReminderScheduleInput,
  now: Date = new Date(),
  useArabicDigits = false
): ScheduledNotificationPlanItem[] {
  const todayParts = getLibyaDateParts(now);
  const cutoffMs = now.getTime() + 15_000;
  const candidates: Omit<ScheduledNotificationPlanItem, 'id'>[] = [];

  const addCandidate = (at: Date, rawTitle: string, rawBody: string, extra: NotificationExtra) => {
    if (!Number.isFinite(at.getTime()) || at.getTime() <= cutoffMs) return;
    candidates.push({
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
      addCandidate(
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
      addCandidate(
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
        'حان وقت صلاة الضحى',
        `دخل وقت منبّه صلاة الضحى بتوقيت ليبيا (${duha.city.name}) الساعة ${time12h}. يستمر وقت الضحى حتى ${duha.endLabel} (قبل الظهر بـ 10 دقائق).`,
        { kind: 'duha', tab: 'prayer' }
      );
    }

    // 3. Qiyam al-Layl Reminder (evaluating 00:05 Libya time for that calendar day's predawn window)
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
      addCandidate(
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
        addCandidate(
          libyaMinutesToDate(dParts.year, dParts.month, dParts.day, eveMin),
          'تذكير بصيام الأيام البيض غداً',
          `غداً يبدأ أول الأيام البيض (13، 14، 15 من ${whiteInfo.monthNameAr}). لا تنسَ تبييت نية الصيام الليلة.`,
          { kind: 'white_days', tab: 'prayer' }
        );
      }
      if (reminders.whiteDaysNotifyDays && whiteInfo.isTodayWhiteDay) {
        const morningMin = parseHHMMToMinutes(reminders.whiteDaysMorningTime);
        addCandidate(
          libyaMinutesToDate(dParts.year, dParts.month, dParts.day, morningMin),
          whiteInfo.headline,
          `اليوم هو ${whiteInfo.todayHijri.day} من ${whiteInfo.todayHijri.monthNameAr} بتوقيت ليبيا. صيام ثلاثة أيام من كل شهر كصيام الدهر.`,
          { kind: 'white_days', tab: 'prayer' }
        );
      }
    }

    // 5. Custom Daily Adhkar Reminders
    for (const item of reminders.customAdhkarReminders) {
      if (!item.enabled) continue;
      const chapter = HISN_CHAPTER_BY_ID[item.chapterId];
      if (!chapter) continue;
      const targetMin = parseHHMMToMinutes(item.timeHHMM);
      const time12h = formatMinutesTo12h(targetMin);
      addCandidate(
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
        addCandidate(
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
        addCandidate(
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
      addCandidate(
        libyaMinutesToDate(dParts.year, dParts.month, dParts.day, targetMin),
        'تذكير بقراءة سورة الكهف',
        `جمعة مباركة! حان موعد التذكير الأسبوعي بقراءة سورة الكهف الساعة ${alertTime12h} بتوقيت ليبيا (${prayersSchedule.city.name}) لتنال النور ما بين الجمعتين.`,
        { kind: 'friday_kahf', tab: 'prayer' }
      );
    }
  }

  candidates.sort((a, b) => a.at.getTime() - b.at.getTime());

  return candidates.slice(0, MAX_SCHEDULED_NOTIFICATIONS).map((item, idx) => ({
    ...item,
    id: SCHEDULED_ID_BASE + 1 + idx,
  }));
}

export async function checkSystemNotificationPermission(): Promise<NotificationPermStatus> {
  if (!Capacitor.isNativePlatform()) {
    return mapBrowserPermission(getBrowserNotificationPermission());
  }
  try {
    const res = await LocalNotifications.checkPermissions();
    return mapCapacitorPermission(res.display);
  } catch {
    return 'denied';
  }
}

export async function requestSystemNotificationPermission(): Promise<NotificationPermStatus> {
  if (!Capacitor.isNativePlatform()) {
    const res = await requestBrowserNotificationPermission();
    return mapBrowserPermission(res);
  }
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === 'granted') return 'granted';
    const requested = await LocalNotifications.requestPermissions();
    return mapCapacitorPermission(requested.display);
  } catch {
    return 'denied';
  }
}

export async function checkExactAlarmSetting(): Promise<ExactAlarmStatus> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return 'unsupported';
  }
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    return mapExactSetting(res.exact_alarm);
  } catch {
    return 'unsupported';
  }
}

export async function openExactAlarmSettings(): Promise<ExactAlarmStatus> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return 'unsupported';
  }
  try {
    const res = await LocalNotifications.changeExactNotificationSetting();
    return mapExactSetting(res.exact_alarm);
  } catch {
    return checkExactAlarmSetting();
  }
}

export async function ensureAndroidNotificationChannels(accentHex: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return;
  }
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_SOUND_ID,
      name: 'تنبيهات أذكار الأوابين',
      description: 'إشعارات مواقيت الصلاة والأذكار اليومية وقيام الليل والأيام البيض',
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: accentHex,
    });
    await LocalNotifications.createChannel({
      id: CHANNEL_SILENT_ID,
      name: 'تنبيهات صامتة — أذكار الأوابين',
      description: 'إشعارات صامتة بدون صوت عند كتم نغمة التنبيهات',
      importance: 2,
      visibility: 1,
      vibration: false,
      lights: false,
    });
  } catch {
    // Ignore channel creation failures on older Android versions
  }
}

async function cancelPendingInRange(minId: number, maxIdExclusive: number): Promise<void> {
  const pending = await LocalNotifications.getPending();
  const toCancel = pending.notifications.filter(
    (n) => n.id >= minId && n.id < maxIdExclusive
  );
  if (toCancel.length > 0) {
    await LocalNotifications.cancel({
      notifications: toCancel.map((n) => ({ id: n.id })),
    });
  }
}

export function cancelScheduledNativeNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return Promise.resolve();
  }
  return enqueueOperation(async () => {
    try {
      await cancelPendingInRange(SCHEDULED_ID_BASE, SCHEDULED_ID_MAX);
    } catch {
      // Ignore native cancel errors
    }
  });
}

export function syncNativeNotifications(
  reminders: ReminderScheduleInput,
  options: { useArabicDigits: boolean; accentHex: string; now?: Date }
): Promise<number> {
  if (!Capacitor.isNativePlatform()) {
    return Promise.resolve(0);
  }
  return enqueueOperation(async () => {
    try {
      const perm = await checkSystemNotificationPermission();
      if (perm !== 'granted' || !reminders.notificationsEnabled) {
        await cancelPendingInRange(SCHEDULED_ID_BASE, SCHEDULED_ID_MAX);
        return 0;
      }

      await ensureAndroidNotificationChannels(options.accentHex);

      const exactStatus = await checkExactAlarmSetting();
      const allowExact =
        Capacitor.getPlatform() !== 'android' || exactStatus === 'granted';

      const plan = buildScheduledNotificationPlan(
        reminders,
        options.now ?? new Date(),
        options.useArabicDigits
      );

      await cancelPendingInRange(SCHEDULED_ID_BASE, SCHEDULED_ID_MAX);

      if (plan.length === 0) {
        return 0;
      }

      const channelId = reminders.soundEnabled ? CHANNEL_SOUND_ID : CHANNEL_SILENT_ID;
      const notifications: LocalNotificationSchema[] = plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        largeBody: item.body,
        schedule: {
          at: item.at,
          allowWhileIdle: true,
        },
        channelId,
        smallIcon: 'ic_stat_azkar',
        iconColor: options.accentHex,
        autoCancel: true,
        foreground: reminders.soundEnabled,
        isExactNotification: allowExact,
        extra: item.extra,
      }));

      await LocalNotifications.schedule({ notifications });
      return plan.length;
    } catch {
      return 0;
    }
  });
}

export async function sendTestSystemNotification(options: {
  soundEnabled: boolean;
  accentHex: string;
  useArabicDigits: boolean;
}): Promise<boolean> {
  const title = formatDigits('أذكار الأوابين', options.useArabicDigits);
  const body = formatDigits(
    'الإشعارات تعمل بنجاح! ستصلك تنبيهات الصلاة والأذكار في أوقاتها بإذن الله.',
    options.useArabicDigits
  );

  if (!Capacitor.isNativePlatform()) {
    if (getBrowserNotificationPermission() !== 'granted') return false;
    sendBrowserNotification(title, body);
    return true;
  }

  return enqueueOperation(async () => {
    try {
      const perm = await checkSystemNotificationPermission();
      if (perm !== 'granted') return false;

      await ensureAndroidNotificationChannels(options.accentHex);
      await cancelPendingInRange(TEST_NOTIFICATION_ID, TEST_NOTIFICATION_ID + 1);

      const exactStatus = await checkExactAlarmSetting();
      const allowExact =
        Capacitor.getPlatform() !== 'android' || exactStatus === 'granted';

      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_NOTIFICATION_ID,
            title,
            body,
            largeBody: body,
            schedule: {
              at: new Date(Date.now() + 1500),
              allowWhileIdle: true,
            },
            channelId: options.soundEnabled ? CHANNEL_SOUND_ID : CHANNEL_SILENT_ID,
            smallIcon: 'ic_stat_azkar',
            iconColor: options.accentHex,
            autoCancel: true,
            foreground: true,
            isExactNotification: allowExact,
            extra: { kind: 'test', tab: 'azkar' } satisfies NotificationExtra,
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  });
}

export function registerNotificationTapListener(
  onAction: (extra: NotificationExtra) => void
): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }
  let cancelled = false;
  let handle: PluginListenerHandle | null = null;

  LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const rawExtra = event?.notification?.extra;
    if (!rawExtra || typeof rawExtra !== 'object') return;
    const obj = rawExtra as Record<string, unknown>;
    const kind = typeof obj.kind === 'string' ? obj.kind : 'general';
    const chapterId = typeof obj.chapterId === 'string' ? obj.chapterId : undefined;
    const tab = obj.tab === 'prayer' || obj.tab === 'azkar' ? obj.tab : undefined;
    onAction({ kind, chapterId, tab });
  })
    .then((listenerHandle) => {
      if (cancelled) {
        listenerHandle.remove().catch(() => {});
      } else {
        handle = listenerHandle;
      }
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    if (handle) {
      handle.remove().catch(() => {});
    }
  };
}
