import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DAILY_ESSENTIAL_ITEMS,
  DEFAULT_TASBEEH_FORMULAS,
  HISN_CHAPTER_BY_ID,
  HISN_ITEM_BY_ID,
  TasbeehFormula,
} from '../data/azkarData';
import {
  initializeAppStorage,
  persistDailyProgress,
  persistFavorites,
  persistReminders,
  persistSettings,
  persistTasbeeh,
} from '../storage/appStorage';
import {
  exportBackupToAndroidShare,
  restoreBackupAtomically,
} from '../storage/backup';
import type {
  ActiveAlarm,
  AtomicRestoreResult,
  BackupValidationResult,
  CustomAdhkarReminder,
  DailyProgressState,
  DuhaAlarmMode,
  PersistedAppState,
  QiyamAlarmMode,
  ReminderSettings,
  TasbeehState,
  ThemeMode,
  UserSettings,
} from '../storage/types';
import {
  getDefaultDailyProgress,
  getDefaultReminders,
  getDefaultSettings,
  getDefaultTasbeeh,
  validateBackupJson,
} from '../storage/validators';
import { playSereneChime } from '../utils/alarmAudio';
import {
  cancelScheduledNativeNotifications,
  type ExactAlarmStatus,
  getNativeNotificationStatus,
  type NotificationPermStatus,
  openBatteryOptimizationSettings as openNativeBatterySettings,
  openExactAlarmSettings,
  openSystemNotificationSettings as openNativeNotifSettings,
  registerForegroundAlarmListener,
  registerNativeResumeListener,
  requestSystemNotificationPermission,
  sendTestSystemNotification,
  syncNativeNotifications,
} from '../utils/nativeNotifications';
import {
  calculateLibyaDailyPrayers,
  calculateLibyaDuhaSchedule,
  calculateLibyaQiyamSchedule,
  formatMinutesTo12h,
  getLibyaDateKey,
  getLibyaDateParts,
  getLibyaWeekdayIndex,
  getLibyaWhiteDaysInfo,
  isValidLibyanCityId,
  minutesToHHMM,
  parseHHMMToMinutes,
  PrayerId,
} from '../utils/libyaTime';
import {
  ACCENT_THEMES,
  applyAccentTheme,
  applySacredTypography,
} from '../utils/themeAndDigits';

export type {
  ActiveAlarm,
  AtomicRestoreResult,
  BackupValidationResult,
  CustomAdhkarReminder,
  DailyProgressState,
  DuhaAlarmMode,
  PersistedAppState,
  QiyamAlarmMode,
  ReminderSettings,
  TasbeehState,
  ThemeMode,
  UserSettings,
};

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

export function getResolvedQiyamAlarmHHMM(
  reminders: ReminderSettings,
  schedule: ReturnType<typeof calculateLibyaQiyamSchedule>
): string {
  switch (reminders.qiyamMode) {
    case 'last_third':
      return schedule.lastThirdHHMM;
    case 'before_fajr_60':
      return minutesToHHMM(schedule.fajrMinutes - 60);
    case 'before_fajr_30':
      return minutesToHHMM(schedule.fajrMinutes - 30);
    case 'custom':
      return reminders.qiyamCustomTime || '03:00';
  }
}

export function getResolvedDuhaAlarmHHMM(
  reminders: ReminderSettings,
  schedule: ReturnType<typeof calculateLibyaDuhaSchedule>
): string {
  switch (reminders.duhaMode) {
    case 'start':
      return schedule.startHHMM;
    case 'best':
      return schedule.bestHHMM;
    case 'before_end_30':
      return minutesToHHMM(Math.max(schedule.startMinutes, schedule.endMinutes - 30));
    case 'custom':
      return reminders.duhaCustomTime || '09:30';
  }
}

type StorageSlice = 'settings' | 'reminders' | 'daily' | 'favorites' | 'tasbeeh';

export function useAdhkarStore(enableSecondTicker = true) {
  const [isHydrated, setIsHydrated] = useState(false);
  const dirtySlicesRef = useRef<Set<StorageSlice>>(new Set());

  const [settings, setSettings] = useState<UserSettings>(() => {
    const prefersDark =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    return getDefaultSettings(prefersDark);
  });
  const [reminders, setReminders] = useState<ReminderSettings>(getDefaultReminders);
  const [daily, setDaily] = useState<DailyProgressState>(() => getDefaultDailyProgress());
  const [favoriteChapterIds, setFavoriteChapterIds] = useState<string[]>([]);
  const [tasbeeh, setTasbeeh] = useState<TasbeehState>(() => getDefaultTasbeeh());
  const [now, setNow] = useState<Date>(() => new Date());
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermStatus>('prompt');
  const [exactAlarmStatus, setExactAlarmStatus] = useState<ExactAlarmStatus>('unsupported');
  const [ignoringBatteryOptimizations, setIgnoringBatteryOptimizations] =
    useState<boolean | null>(null);
  const [workScheduled, setWorkScheduled] = useState<boolean>(false);
  const [scheduledNotificationsCount, setScheduledNotificationsCount] = useState<number>(0);

  const settingsRef = useRef<UserSettings>(settings);
  settingsRef.current = settings;
  const remindersRef = useRef<ReminderSettings>(reminders);
  remindersRef.current = reminders;

  const activeAccentHex = useMemo(
    () => (ACCENT_THEMES.find((t) => t.id === settings.accentColor) ?? ACCENT_THEMES[0]).primary,
    [settings.accentColor]
  );

  // Hydrate all state from Capacitor Preferences (running safe one-time localStorage migration first)
  useEffect(() => {
    let active = true;
    initializeAppStorage()
      .then(({ state }) => {
        if (!active) return;
        const dirty = dirtySlicesRef.current;
        if (!dirty.has('settings')) setSettings(state.settings);
        if (!dirty.has('reminders')) setReminders(state.reminders);
        if (!dirty.has('daily')) setDaily(state.daily);
        if (!dirty.has('favorites')) setFavoriteChapterIds(state.favorites);
        if (!dirty.has('tasbeeh')) setTasbeeh(state.tasbeeh);
        setIsHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Check native notification, exact-alarm, battery optimization & WorkManager status on mount and resume
  useEffect(() => {
    let active = true;
    const applySnapshot = (snap: Awaited<ReturnType<typeof getNativeNotificationStatus>>) => {
      if (!active) return;
      setNotificationPermission(snap.notificationPermission);
      setExactAlarmStatus(snap.exactAlarmStatus);
      setIgnoringBatteryOptimizations(snap.ignoringBatteryOptimizations);
      setWorkScheduled(snap.workScheduled);
      if (snap.scheduledCount > 0 || snap.notificationPermission !== 'granted') {
        setScheduledNotificationsCount(snap.scheduledCount);
      }
    };

    getNativeNotificationStatus().then(applySnapshot).catch(() => {});

    const unlistenResume = registerNativeResumeListener(async (snap) => {
      applySnapshot(snap);
      const curReminders = remindersRef.current;
      if (curReminders.notificationsEnabled && snap.notificationPermission === 'granted') {
        await Promise.all([
          persistSettings(settingsRef.current),
          persistReminders(curReminders),
        ]).catch(() => {});
        const syncRes = await syncNativeNotifications();
        if (!active) return;
        setScheduledNotificationsCount(syncRes.scheduledCount);
        setWorkScheduled(syncRes.workScheduled);
        setExactAlarmStatus(syncRes.exactAlarmsGranted ? 'granted' : snap.exactAlarmStatus);
      }
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        getNativeNotificationStatus().then(applySnapshot).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      unlistenResume();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sync dark mode + 6-color CSS variables + native SystemBars icon contrast + Preferences
  useEffect(() => {
    if (!isHydrated) return;
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    applyAccentTheme(settings.accentColor);
    applySacredTypography(settings.sacredFont, settings.lineHeightScale);

    if (Capacitor.isNativePlatform()) {
      SystemBars.setStyle({
        bar: SystemBarType.StatusBar,
        style: SystemBarsStyle.Dark,
      }).catch(() => {});
      SystemBars.setStyle({
        bar: SystemBarType.NavigationBar,
        style: settings.theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      }).catch(() => {});
    }

    persistSettings(settings).catch(() => {});
  }, [isHydrated, settings]);

  useEffect(() => {
    if (!isHydrated) return;
    persistReminders(reminders).catch(() => {});
  }, [isHydrated, reminders]);

  useEffect(() => {
    if (!isHydrated) return;
    persistDailyProgress(daily).catch(() => {});
  }, [isHydrated, daily]);

  useEffect(() => {
    if (!isHydrated) return;
    persistFavorites(favoriteChapterIds).catch(() => {});
  }, [isHydrated, favoriteChapterIds]);

  useEffect(() => {
    if (!isHydrated) return;
    persistTasbeeh(tasbeeh).catch(() => {});
  }, [isHydrated, tasbeeh]);

  // Live ticker: 1s for countdown tabs (azkar/prayer), 15s elsewhere for midnight/alarm accuracy
  useEffect(() => {
    const tick = () => {
      const current = new Date();
      setNow(current);
      const todayLibya = getLibyaDateKey(current);
      setDaily((prev) =>
        prev.dateKey === todayLibya ? prev : { dateKey: todayLibya, counts: {} }
      );
      setTasbeeh((prev) =>
        prev.dateKey === todayLibya ? prev : { ...prev, dateKey: todayLibya, todayTotal: 0 }
      );
    };

    if (enableSecondTicker) {
      tick();
    }
    const intervalMs = enableSecondTicker ? 1000 : 15000;
    const intervalId = window.setInterval(tick, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enableSecondTicker]);

  const libyaParts = useMemo(() => getLibyaDateParts(now), [now]);
  const libyaMinuteKey = `${libyaParts.dateKey}-${libyaParts.hour}-${libyaParts.minute}`;

  const dailyPrayers = useMemo(
    () => calculateLibyaDailyPrayers(reminders.cityId, now),
    [reminders.cityId, now]
  );
  const duhaSchedule = useMemo(
    () => calculateLibyaDuhaSchedule(reminders.cityId, now),
    [reminders.cityId, now]
  );
  const qiyamSchedule = useMemo(
    () => calculateLibyaQiyamSchedule(reminders.cityId, now),
    [reminders.cityId, libyaMinuteKey]
  );
  const whiteDaysInfo = useMemo(
    () => getLibyaWhiteDaysInfo(now),
    [libyaParts.dateKey]
  );

  // Minute-stable Duha snapshot for resolvedDuhaHHMM and test buttons
  const alarmPrayerSnapshot = useMemo(
    () => calculateLibyaDailyPrayers(reminders.cityId, now),
    [reminders.cityId, libyaParts.dateKey]
  );
  const alarmDuhaSnapshot = useMemo(
    () => calculateLibyaDuhaSchedule(reminders.cityId, now),
    [reminders.cityId, libyaParts.dateKey]
  );

  const resolvedQiyamHHMM = useMemo(
    () => getResolvedQiyamAlarmHHMM(reminders, qiyamSchedule),
    [reminders, qiyamSchedule]
  );

  const resolvedDuhaHHMM = useMemo(
    () => getResolvedDuhaAlarmHHMM(reminders, alarmDuhaSnapshot),
    [reminders, alarmDuhaSnapshot]
  );

  const fireAlarm = useCallback(
    (alarm: ActiveAlarm) => {
      setActiveAlarm(alarm);
      if (remindersRef.current.soundEnabled) {
        playSereneChime();
      }
      triggerHaptic([140, 90, 140, 90, 220], settingsRef.current.hapticsEnabled);
    },
    []
  );

  // Foreground alarms delivered directly by native AzkarAlarmReceiver (prevents double audio/notification)
  useEffect(() => {
    const validKinds: ReadonlySet<string> = new Set([
      'prayer',
      'duha',
      'qiyam',
      'white_days',
      'custom_dhikr',
      'mon_thu_fasting',
      'friday_dua',
      'friday_kahf',
    ]);
    return registerForegroundAlarmListener((payload) => {
      const safeKind = (
        validKinds.has(payload.kind) ? payload.kind : 'prayer'
      ) as ActiveAlarm['kind'];
      fireAlarm({
        kind: safeKind,
        title: payload.title,
        body: payload.body,
        timeLabel: payload.timeLabel,
        chapterId: payload.chapterId,
      });
    });
  }, [fireAlarm]);

  // Sync rolling 7-day native alarms whenever settings/date/permission change,
  // explicitly awaiting Capacitor Preferences persistence first so Java reads fresh JSON.
  useEffect(() => {
    if (!isHydrated || !Capacitor.isNativePlatform()) return;
    let active = true;

    const runSync = async () => {
      await Promise.all([
        persistSettings(settings),
        persistReminders(reminders),
      ]).catch(() => {});
      if (!active) return;

      if (!reminders.notificationsEnabled || notificationPermission !== 'granted') {
        await cancelScheduledNativeNotifications();
        if (active) {
          setScheduledNotificationsCount(0);
          setWorkScheduled(false);
        }
        return;
      }
      const syncRes = await syncNativeNotifications();
      if (active) {
        setScheduledNotificationsCount(syncRes.scheduledCount);
        setWorkScheduled(syncRes.workScheduled);
        setExactAlarmStatus(syncRes.exactAlarmsGranted ? 'granted' : 'prompt');
      }
    };

    const timerId = window.setTimeout(runSync, 350);
    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [
    activeAccentHex,
    exactAlarmStatus,
    isHydrated,
    libyaParts.dateKey,
    notificationPermission,
    reminders,
    settings,
  ]);

  const setNotificationsEnabled = useCallback(
    async (
      enabled: boolean
    ): Promise<{
      enabled: boolean;
      permission: NotificationPermStatus;
      scheduledCount: number;
    }> => {
      dirtySlicesRef.current.add('reminders');
      if (!enabled) {
        const nextReminders: ReminderSettings = {
          ...reminders,
          notificationsEnabled: false,
        };
        setReminders((prev) => ({ ...prev, notificationsEnabled: false }));
        await persistReminders(nextReminders).catch(() => {});
        await cancelScheduledNativeNotifications();
        setScheduledNotificationsCount(0);
        setWorkScheduled(false);
        return {
          enabled: false,
          permission: notificationPermission,
          scheduledCount: 0,
        };
      }

      const perm = await requestSystemNotificationPermission();
      setNotificationPermission(perm);

      if (perm !== 'granted') {
        const nextReminders: ReminderSettings = {
          ...reminders,
          notificationsEnabled: false,
        };
        setReminders((prev) => ({ ...prev, notificationsEnabled: false }));
        await persistReminders(nextReminders).catch(() => {});
        await cancelScheduledNativeNotifications();
        setScheduledNotificationsCount(0);
        setWorkScheduled(false);
        return { enabled: false, permission: perm, scheduledCount: 0 };
      }

      const nextReminders: ReminderSettings = {
        ...reminders,
        notificationsEnabled: true,
      };
      setReminders((prev) => ({ ...prev, notificationsEnabled: true }));

      if (Capacitor.isNativePlatform()) {
        await Promise.all([
          persistSettings(settings),
          persistReminders(nextReminders),
        ]).catch(() => {});
        const syncRes = await syncNativeNotifications();
        setExactAlarmStatus(syncRes.exactAlarmsGranted ? 'granted' : 'prompt');
        setScheduledNotificationsCount(syncRes.scheduledCount);
        setWorkScheduled(syncRes.workScheduled);
        return {
          enabled: true,
          permission: perm,
          scheduledCount: syncRes.scheduledCount,
        };
      }

      return { enabled: true, permission: perm, scheduledCount: 0 };
    },
    [notificationPermission, reminders, settings]
  );

  const sendTestNotification = useCallback(async (): Promise<boolean> => {
    const perm = await requestSystemNotificationPermission();
    setNotificationPermission(perm);
    if (perm !== 'granted') return false;
    return sendTestSystemNotification({
      soundEnabled: reminders.soundEnabled,
      accentHex: activeAccentHex,
      useArabicDigits: settings.useArabicDigits,
    });
  }, [activeAccentHex, reminders.soundEnabled, settings.useArabicDigits]);

  const requestExactAlarms = useCallback(async (): Promise<ExactAlarmStatus> => {
    const status = await openExactAlarmSettings();
    setExactAlarmStatus(status);
    return status;
  }, []);

  const openNotificationSettings = useCallback(async (): Promise<boolean> => {
    return openNativeNotifSettings();
  }, []);

  const openBatteryOptimizationSettings = useCallback(async (): Promise<boolean> => {
    return openNativeBatterySettings();
  }, []);

  const dismissActiveAlarm = useCallback(() => setActiveAlarm(null), []);

  const testDuhaAlarm = useCallback(() => {
    const duhaTime12h = formatMinutesTo12h(parseHHMMToMinutes(resolvedDuhaHHMM));
    fireAlarm({
      kind: 'duha',
      title: 'تجربة منبّه صلاة الضحى',
      body: `يبدأ وقت صلاة الضحى في ${alarmDuhaSnapshot.city.name} الساعة ${alarmDuhaSnapshot.startLabel}، وأفضل وقتها ${alarmDuhaSnapshot.bestLabel}، وتنتهي الساعة ${alarmDuhaSnapshot.endLabel} بتوقيت ليبيا.`,
      timeLabel: duhaTime12h,
      isTest: true,
    });
  }, [fireAlarm, alarmDuhaSnapshot, resolvedDuhaHHMM]);

  const testQiyamAlarm = useCallback(() => {
    fireAlarm({
      kind: 'qiyam',
      title: 'تجربة منبّه قيام الليل',
      body: `موعد الثلث الأخير الليلة في ${qiyamSchedule.city.name} يبدأ الساعة ${qiyamSchedule.lastThirdLabel} وينتهي بأذان الفجر الساعة ${qiyamSchedule.fajrLabel} بتوقيت ليبيا.`,
      timeLabel: qiyamSchedule.lastThirdLabel,
      isTest: true,
    });
  }, [fireAlarm, qiyamSchedule]);

  const testWhiteDaysAlarm = useCallback(() => {
    fireAlarm({
      kind: 'white_days',
      title: 'تجربة منبّه الأيام البيض',
      body: `${whiteDaysInfo.headline} — ${whiteDaysInfo.subtext}. يُستحب تبييت نية الصيام واغتنام أجرها العظيم.`,
      timeLabel: `${whiteDaysInfo.todayHijri.day} ${whiteDaysInfo.todayHijri.monthNameAr}`,
      isTest: true,
    });
  }, [fireAlarm, whiteDaysInfo]);

  const testMonThuFastingAlarm = useCallback(() => {
    const ishaEntry = alarmPrayerSnapshot.prayers.find((p) => p.id === 'isha');
    const targetMin = ishaEntry ? (ishaEntry.minutes - 10 + 1440) % 1440 : 19 * 60 + 30;
    const alertTime12h = formatMinutesTo12h(targetMin);
    const weekdayIdx = getLibyaWeekdayIndex(new Date());
    const upcomingDay = weekdayIdx >= 1 && weekdayIdx <= 3 ? 'الخميس' : 'الاثنين';
    fireAlarm({
      kind: 'mon_thu_fasting',
      title: `تذكير بصيام يوم ${upcomingDay}`,
      body: `يظهر هذا التنبيه كل أحد وأربعاء قبل صلاة العشاء بـ 10 دقائق (${alertTime12h} في ${alarmPrayerSnapshot.city.name} بتوقيت ليبيا) لتذكيرك بتبييت نية صيام الاثنين والخميس.`,
      timeLabel: alertTime12h,
      isTest: true,
    });
  }, [fireAlarm, alarmPrayerSnapshot]);

  const testFridayDuaAlarm = useCallback(() => {
    const maghribEntry = alarmPrayerSnapshot.prayers.find((p) => p.id === 'maghrib');
    const leadMins = reminders.fridayDuaMinutesBeforeMaghrib || 30;
    const targetMin = maghribEntry
      ? (maghribEntry.minutes - leadMins + 1440) % 1440
      : 17 * 60 + 45;
    const alertTime12h = formatMinutesTo12h(targetMin);
    fireAlarm({
      kind: 'friday_dua',
      chapterId: 'ts-6-istighfar-tawbah',
      title: 'ساعة الاستجابة قبل مغرب الجمعة',
      body: `تذكير كل جمعة قبل صلاة المغرب بـ ${leadMins} دقيقة (${alertTime12h} في ${alarmPrayerSnapshot.city.name} بتوقيت ليبيا) بأن هذا الوقت مستجاب فيه الدعاء بإذن الله.`,
      timeLabel: alertTime12h,
      isTest: true,
    });
  }, [
    fireAlarm,
    alarmPrayerSnapshot,
    reminders.fridayDuaMinutesBeforeMaghrib,
  ]);

  const testFridayKahfAlarm = useCallback(() => {
    const kahfHHMM = reminders.fridayKahfTime || '11:00';
    const alertTime12h = formatMinutesTo12h(parseHHMMToMinutes(kahfHHMM));
    fireAlarm({
      kind: 'friday_kahf',
      title: 'تذكير بقراءة سورة الكهف',
      body: `يظهر هذا التنبيه كل يوم جمعة الساعة ${alertTime12h} بتوقيت ليبيا (${alarmPrayerSnapshot.city.name}) لتذكيرك بقراءة سورة الكهف واغتنام نورها ما بين الجمعتين.`,
      timeLabel: alertTime12h,
      isTest: true,
    });
  }, [fireAlarm, alarmPrayerSnapshot.city.name, reminders.fridayKahfTime]);

  const addCustomAdhkarReminder = useCallback(
    (chapterId: string, timeHHMM: string, note?: string) => {
      const chapter = HISN_CHAPTER_BY_ID[chapterId];
      if (!chapter || !/^\d{2}:\d{2}$/.test(timeHHMM)) return;
      dirtySlicesRef.current.add('reminders');
      const newReminder: CustomAdhkarReminder = {
        id: `custom-dhikr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        chapterId,
        chapterTitle: chapter.title,
        timeHHMM,
        enabled: true,
        note: note?.trim() ? note.trim().slice(0, 80) : undefined,
      };
      setReminders((prev) => ({
        ...prev,
        customAdhkarReminders: [newReminder, ...prev.customAdhkarReminders],
      }));
    },
    []
  );

  const updateCustomAdhkarReminder = useCallback(
    (
      id: string,
      patch: Partial<Pick<CustomAdhkarReminder, 'chapterId' | 'timeHHMM' | 'enabled' | 'note'>>
    ) => {
      dirtySlicesRef.current.add('reminders');
      setReminders((prev) => ({
        ...prev,
        customAdhkarReminders: prev.customAdhkarReminders.map((item) => {
          if (item.id !== id) return item;
          const nextChapter =
            patch.chapterId && HISN_CHAPTER_BY_ID[patch.chapterId]
              ? HISN_CHAPTER_BY_ID[patch.chapterId]
              : HISN_CHAPTER_BY_ID[item.chapterId];
          const nextChapterId = nextChapter ? nextChapter.id : item.chapterId;
          const nextTime =
            patch.timeHHMM && /^\d{2}:\d{2}$/.test(patch.timeHHMM)
              ? patch.timeHHMM
              : item.timeHHMM;
          return {
            ...item,
            ...patch,
            chapterId: nextChapterId,
            chapterTitle: nextChapter ? nextChapter.title : item.chapterTitle,
            timeHHMM: nextTime,
            note:
              patch.note !== undefined
                ? patch.note.trim().slice(0, 80) || undefined
                : item.note,
          };
        }),
      }));
    },
    []
  );

  const removeCustomAdhkarReminder = useCallback((id: string) => {
    dirtySlicesRef.current.add('reminders');
    setReminders((prev) => ({
      ...prev,
      customAdhkarReminders: prev.customAdhkarReminders.filter((item) => item.id !== id),
    }));
  }, []);

  const testCustomAdhkarReminder = useCallback(
    (id: string) => {
      const target = reminders.customAdhkarReminders.find((item) => item.id === id);
      if (!target) return;
      const chapter = HISN_CHAPTER_BY_ID[target.chapterId];
      if (!chapter) return;
      const time12h = formatMinutesTo12h(parseHHMMToMinutes(target.timeHHMM));
      fireAlarm({
        kind: 'custom_dhikr',
        chapterId: chapter.id,
        title: `تذكير: ${chapter.title}`,
        body: target.note
          ? `${target.note} — مجدول يومياً الساعة ${time12h} بتوقيت ليبيا.`
          : `تنبيه تذكيري يومي مجدول لقراءة ${chapter.title} الساعة ${time12h} بتوقيت ليبيا.`,
        timeLabel: time12h,
        isTest: true,
      });
    },
    [fireAlarm, reminders.customAdhkarReminders]
  );

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    dirtySlicesRef.current.add('settings');
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    dirtySlicesRef.current.add('settings');
    setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const toggleFeedbackMuted = useCallback(() => {
    dirtySlicesRef.current.add('settings');
    setSettings((prev) => ({ ...prev, feedbackMuted: !prev.feedbackMuted }));
  }, []);

  const updateReminders = useCallback((patch: Partial<ReminderSettings>) => {
    dirtySlicesRef.current.add('reminders');
    setReminders((prev) => {
      const nextCityId =
        patch.cityId !== undefined
          ? isValidLibyanCityId(patch.cityId)
            ? patch.cityId
            : prev.cityId
          : prev.cityId;
      return { ...prev, ...patch, cityId: nextCityId };
    });
  }, []);

  const togglePrayerAlert = useCallback((prayerId: PrayerId) => {
    dirtySlicesRef.current.add('reminders');
    setReminders((prev) => ({
      ...prev,
      prayerAlerts: {
        ...prev.prayerAlerts,
        [prayerId]: !prev.prayerAlerts[prayerId],
      },
    }));
  }, []);

  // Dhikr counting
  const incrementDhikr = useCallback((itemId: string): void => {
    const item = HISN_ITEM_BY_ID[itemId];
    if (!item) return;
    dirtySlicesRef.current.add('daily');
    setDaily((prev) => {
      const today = getLibyaDateKey();
      const baseCounts = prev.dateKey === today ? prev.counts : {};
      const current = baseCounts[itemId] ?? 0;
      if (current >= item.count) {
        return prev.dateKey === today ? prev : { dateKey: today, counts: baseCounts };
      }
      return {
        dateKey: today,
        counts: { ...baseCounts, [itemId]: current + 1 },
      };
    });
  }, []);

  const resetDhikr = useCallback((itemId: string) => {
    dirtySlicesRef.current.add('daily');
    setDaily((prev) => {
      const nextCounts = { ...prev.counts };
      delete nextCounts[itemId];
      return { ...prev, counts: nextCounts };
    });
  }, []);

  const resetChapter = useCallback((chapterId: string) => {
    const chapter = HISN_CHAPTER_BY_ID[chapterId];
    if (!chapter) return;
    dirtySlicesRef.current.add('daily');
    setDaily((prev) => {
      const nextCounts = { ...prev.counts };
      for (const item of chapter.items) {
        delete nextCounts[item.id];
      }
      return { ...prev, counts: nextCounts };
    });
  }, []);

  const toggleFavoriteChapter = useCallback((chapterId: string) => {
    dirtySlicesRef.current.add('favorites');
    setFavoriteChapterIds((prev) =>
      prev.includes(chapterId)
        ? prev.filter((id) => id !== chapterId)
        : [chapterId, ...prev]
    );
  }, []);

  // Tasbeeh actions
  const allTasbeehFormulas = useMemo(
    () => [...DEFAULT_TASBEEH_FORMULAS, ...tasbeeh.customFormulas],
    [tasbeeh.customFormulas]
  );

  const tapTasbeeh = useCallback((): void => {
    dirtySlicesRef.current.add('tasbeeh');
    setTasbeeh((prev) => {
      const today = getLibyaDateKey();
      const baseToday = prev.dateKey === today ? prev.todayTotal : 0;
      return {
        ...prev,
        dateKey: today,
        currentCount: prev.currentCount + 1,
        todayTotal: baseToday + 1,
        lifetimeTotal: prev.lifetimeTotal + 1,
      };
    });
  }, []);

  const selectTasbeehFormula = useCallback((formulaId: string) => {
    dirtySlicesRef.current.add('tasbeeh');
    setTasbeeh((prev) => ({
      ...prev,
      selectedFormulaId: formulaId,
      currentCount: 0,
    }));
  }, []);

  const setTasbeehTarget = useCallback((target: number) => {
    dirtySlicesRef.current.add('tasbeeh');
    setTasbeeh((prev) => ({ ...prev, target }));
  }, []);

  const resetTasbeehCurrent = useCallback(() => {
    dirtySlicesRef.current.add('tasbeeh');
    setTasbeeh((prev) => ({ ...prev, currentCount: 0 }));
  }, []);

  const resetTasbeehAll = useCallback(() => {
    dirtySlicesRef.current.add('tasbeeh');
    setTasbeeh((prev) => ({
      ...prev,
      currentCount: 0,
      todayTotal: 0,
      lifetimeTotal: 0,
    }));
  }, []);

  const addCustomTasbeehFormula = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    dirtySlicesRef.current.add('tasbeeh');
    const newFormula: TasbeehFormula = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      virtue: 'ذكر مضاف شخصياً للسبحة.',
      defaultTarget: 33,
      isCustom: true,
    };
    setTasbeeh((prev) => ({
      ...prev,
      customFormulas: [...prev.customFormulas, newFormula],
      selectedFormulaId: newFormula.id,
      currentCount: 0,
    }));
  }, []);

  const removeCustomTasbeehFormula = useCallback((formulaId: string) => {
    dirtySlicesRef.current.add('tasbeeh');
    setTasbeeh((prev) => {
      const nextCustom = prev.customFormulas.filter((f) => f.id !== formulaId);
      const nextSelected =
        prev.selectedFormulaId === formulaId
          ? DEFAULT_TASBEEH_FORMULAS[0].id
          : prev.selectedFormulaId;
      return {
        ...prev,
        customFormulas: nextCustom,
        selectedFormulaId: nextSelected,
        currentCount: prev.selectedFormulaId === formulaId ? 0 : prev.currentCount,
      };
    });
  }, []);

  // JSON Backup & Atomic Restore
  const exportBackup = useCallback(async () => {
    return exportBackupToAndroidShare({
      settings,
      reminders,
      daily,
      favorites: favoriteChapterIds,
      tasbeeh,
    });
  }, [settings, reminders, daily, favoriteChapterIds, tasbeeh]);

  const previewBackupJson = useCallback((rawText: string): BackupValidationResult => {
    return validateBackupJson(rawText);
  }, []);

  const restoreBackupJson = useCallback(
    async (rawText: string): Promise<AtomicRestoreResult> => {
      const result = await restoreBackupAtomically(rawText);
      if (!result.ok) {
        return result;
      }
      dirtySlicesRef.current.clear();

      const today = getLibyaDateKey();
      const restoredDaily =
        result.state.daily.dateKey === today
          ? result.state.daily
          : { dateKey: today, counts: {} };
      const restoredTasbeeh =
        result.state.tasbeeh.dateKey === today
          ? result.state.tasbeeh
          : { ...result.state.tasbeeh, dateKey: today, todayTotal: 0 };

      setSettings(result.state.settings);
      setReminders(result.state.reminders);
      setDaily(restoredDaily);
      setFavoriteChapterIds(result.state.favorites);
      setTasbeeh(restoredTasbeeh);

      return result;
    },
    []
  );

  const overallDailyStats = useMemo(() => {
    const totalItems = DAILY_ESSENTIAL_ITEMS.length;
    let completedItems = 0;
    for (const item of DAILY_ESSENTIAL_ITEMS) {
      if ((daily.counts[item.id] ?? 0) >= item.count) {
        completedItems += 1;
      }
    }
    const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
    return { completedItems, totalItems, percent };
  }, [daily.counts]);

  return {
    isHydrated,
    now,
    libyaParts,
    dailyPrayers,
    duhaSchedule,
    qiyamSchedule,
    whiteDaysInfo,
    resolvedDuhaHHMM,
    resolvedQiyamHHMM,
    settings,
    reminders,
    activeAlarm,
    notificationPermission,
    exactAlarmStatus,
    ignoringBatteryOptimizations,
    workScheduled,
    scheduledNotificationsCount,
    daily,
    favoriteChapterIds,
    tasbeeh,
    allTasbeehFormulas,
    overallDailyStats,
    updateSettings,
    toggleTheme,
    toggleFeedbackMuted,
    updateReminders,
    togglePrayerAlert,
    setNotificationsEnabled,
    sendTestNotification,
    requestExactAlarms,
    openNotificationSettings,
    openBatteryOptimizationSettings,
    dismissActiveAlarm,
    testDuhaAlarm,
    testQiyamAlarm,
    testWhiteDaysAlarm,
    testMonThuFastingAlarm,
    testFridayDuaAlarm,
    testFridayKahfAlarm,
    addCustomAdhkarReminder,
    updateCustomAdhkarReminder,
    removeCustomAdhkarReminder,
    testCustomAdhkarReminder,
    exportBackup,
    previewBackupJson,
    restoreBackupJson,
    incrementDhikr,
    resetDhikr,
    resetChapter,
    toggleFavoriteChapter,
    tapTasbeeh,
    selectTasbeehFormula,
    setTasbeehTarget,
    resetTasbeehCurrent,
    resetTasbeehAll,
    addCustomTasbeehFormula,
    removeCustomTasbeehFormula,
  };
}
