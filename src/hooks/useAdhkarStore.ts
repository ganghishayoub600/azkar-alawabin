import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DAILY_ESSENTIAL_ITEMS,
  DEFAULT_TASBEEH_FORMULAS,
  HISN_CHAPTER_BY_ID,
  HISN_ITEM_BY_ID,
  TasbeehFormula,
} from '../data/azkarData';
import {
  getBrowserNotificationPermission,
  playSereneChime,
  sendBrowserNotification,
} from '../utils/alarmAudio';
import {
  cancelScheduledNativeNotifications,
  checkExactAlarmSetting,
  checkSystemNotificationPermission,
  type ExactAlarmStatus,
  type NotificationPermStatus,
  openExactAlarmSettings,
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
  AccentColorId,
  applyAccentTheme,
  applySacredTypography,
  formatDigits,
  SacredFontId,
} from '../utils/themeAndDigits';

export type ThemeMode = 'light' | 'dark';
export type QiyamAlarmMode = 'last_third' | 'before_fajr_60' | 'before_fajr_30' | 'custom';
export type DuhaAlarmMode = 'start' | 'best' | 'before_end_30' | 'custom';

export interface UserSettings {
  theme: ThemeMode;
  accentColor: AccentColorId;
  useArabicDigits: boolean;
  digitsDefaultVersion?: number;
  fontScalePercent: number; // 80 to 160
  sacredFont: SacredFontId; // 'amiri' | 'scheherazade'
  lineHeightScale: number; // 1.7 to 2.9
  hapticsEnabled: boolean;
  feedbackMuted: boolean;
  autoScrollNext: boolean;
}

export interface CustomAdhkarReminder {
  id: string;
  chapterId: string;
  timeHHMM: string; // "HH:MM" in 24h Libya time
  enabled: boolean;
  note?: string;
}

export interface ReminderSettings {
  cityId: string;
  notificationsEnabled: boolean;
  prayerAlerts: Record<PrayerId, boolean>;
  duhaEnabled: boolean;
  duhaMode: DuhaAlarmMode;
  duhaCustomTime: string;
  qiyamEnabled: boolean;
  qiyamMode: QiyamAlarmMode;
  qiyamCustomTime: string;
  whiteDaysEnabled: boolean;
  whiteDaysNotifyEve: boolean;
  whiteDaysNotifyDays: boolean;
  whiteDaysEveTime: string;
  whiteDaysMorningTime: string;
  monThuFastingEnabled: boolean;
  fridayDuaEnabled: boolean;
  fridayDuaMinutesBeforeMaghrib: number; // 15 | 30 | 45 | 60
  fridayKahfEnabled: boolean;
  fridayKahfTime: string; // default "11:00"
  customAdhkarReminders: CustomAdhkarReminder[];
  soundEnabled: boolean;
}

export interface ActiveAlarm {
  kind:
    | 'prayer'
    | 'duha'
    | 'qiyam'
    | 'white_days'
    | 'custom_dhikr'
    | 'mon_thu_fasting'
    | 'friday_dua'
    | 'friday_kahf';
  title: string;
  body: string;
  timeLabel: string;
  chapterId?: string;
  isTest?: boolean;
}

export interface DailyProgressState {
  dateKey: string;
  counts: Record<string, number>;
}

export interface TasbeehState {
  dateKey: string;
  selectedFormulaId: string;
  currentCount: number;
  target: number; // 33 | 100 | 0 (infinity)
  todayTotal: number;
  lifetimeTotal: number;
  customFormulas: TasbeehFormula[];
}

const STORAGE_KEYS = {
  settings: 'sakinah_adhkar_settings_v1',
  daily: 'sakinah_hisn_daily_v2',
  favorites: 'sakinah_hisn_favorites_v2',
  tasbeeh: 'sakinah_adhkar_tasbeeh_v1',
  reminders: 'sakinah_adhkar_reminders_v2',
  firedAlarms: 'sakinah_adhkar_fired_alarms_v2',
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

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isValidHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function toSafeNonNegInt(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
}

function getInitialSettings(): UserSettings {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const defaults: UserSettings = {
    theme: prefersDark ? 'dark' : 'light',
    accentColor: 'purple',
    useArabicDigits: false,
    digitsDefaultVersion: 2,
    fontScalePercent: 100,
    sacredFont: 'amiri',
    lineHeightScale: 2.25,
    hapticsEnabled: true,
    feedbackMuted: false,
    autoScrollNext: true,
  };
  const saved = readJson<Partial<UserSettings>>(STORAGE_KEYS.settings, {});
  const rawScale = Number(saved.fontScalePercent ?? defaults.fontScalePercent);
  const rawLineHeight = Number(saved.lineHeightScale ?? defaults.lineHeightScale);
  const resolvedUseArabicDigits =
    saved.digitsDefaultVersion === 2 ? Boolean(saved.useArabicDigits) : false;
  const validTheme: ThemeMode =
    saved.theme === 'dark' || saved.theme === 'light' ? saved.theme : defaults.theme;
  const validAccent: AccentColorId = ACCENT_THEMES.some((t) => t.id === saved.accentColor)
    ? (saved.accentColor as AccentColorId)
    : defaults.accentColor;
  return {
    ...defaults,
    ...saved,
    theme: validTheme,
    accentColor: validAccent,
    useArabicDigits: resolvedUseArabicDigits,
    digitsDefaultVersion: 2,
    sacredFont: saved.sacredFont === 'scheherazade' ? 'scheherazade' : 'amiri',
    hapticsEnabled:
      typeof saved.hapticsEnabled === 'boolean' ? saved.hapticsEnabled : defaults.hapticsEnabled,
    feedbackMuted:
      typeof saved.feedbackMuted === 'boolean' ? saved.feedbackMuted : defaults.feedbackMuted,
    autoScrollNext:
      typeof saved.autoScrollNext === 'boolean' ? saved.autoScrollNext : defaults.autoScrollNext,
    fontScalePercent: Number.isFinite(rawScale)
      ? Math.min(160, Math.max(80, rawScale))
      : 100,
    lineHeightScale: Number.isFinite(rawLineHeight)
      ? Math.min(2.9, Math.max(1.7, rawLineHeight))
      : 2.25,
  };
}

const DEFAULT_CUSTOM_ADHKAR_REMINDERS: CustomAdhkarReminder[] = [
  {
    id: 'preset-morning',
    chapterId: 'dn-2-morning',
    timeHHMM: '06:30',
    enabled: false,
    note: 'افتتاح اليوم بالذكر والحفظ',
  },
  {
    id: 'preset-evening',
    chapterId: 'dn-3-evening',
    timeHHMM: '17:30',
    enabled: false,
    note: 'التحصين عند المساء',
  },
  {
    id: 'preset-istighfar',
    chapterId: 'ts-6-istighfar-tawbah',
    timeHHMM: '22:00',
    enabled: false,
    note: 'ختام اليوم بالاستغفار والتوبة',
  },
];

function sanitizeCustomReminders(raw: unknown): CustomAdhkarReminder[] {
  if (!Array.isArray(raw)) return DEFAULT_CUSTOM_ADHKAR_REMINDERS;
  return raw
    .filter(
      (item): item is CustomAdhkarReminder =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CustomAdhkarReminder).id === 'string' &&
        typeof (item as CustomAdhkarReminder).chapterId === 'string' &&
        Boolean(HISN_CHAPTER_BY_ID[(item as CustomAdhkarReminder).chapterId]) &&
        typeof (item as CustomAdhkarReminder).timeHHMM === 'string' &&
        /^\d{2}:\d{2}$/.test((item as CustomAdhkarReminder).timeHHMM)
    )
    .map((item) => ({
      id: item.id,
      chapterId: item.chapterId,
      timeHHMM: item.timeHHMM,
      enabled: Boolean(item.enabled),
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 80) : undefined,
    }));
}

function getInitialReminders(): ReminderSettings {
  const defaults: ReminderSettings = {
    cityId: 'tripoli',
    notificationsEnabled: false,
    prayerAlerts: {
      fajr: true,
      sunrise: false,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
    },
    duhaEnabled: false,
    duhaMode: 'start',
    duhaCustomTime: '09:30',
    qiyamEnabled: false,
    qiyamMode: 'last_third',
    qiyamCustomTime: '03:00',
    whiteDaysEnabled: false,
    whiteDaysNotifyEve: true,
    whiteDaysNotifyDays: true,
    whiteDaysEveTime: '20:00',
    whiteDaysMorningTime: '07:30',
    monThuFastingEnabled: true,
    fridayDuaEnabled: true,
    fridayDuaMinutesBeforeMaghrib: 30,
    fridayKahfEnabled: true,
    fridayKahfTime: '11:00',
    customAdhkarReminders: DEFAULT_CUSTOM_ADHKAR_REMINDERS,
    soundEnabled: true,
  };
  const saved = readJson<Partial<ReminderSettings>>(STORAGE_KEYS.reminders, {});
  const rawFridayLead = Number(
    saved.fridayDuaMinutesBeforeMaghrib ?? defaults.fridayDuaMinutesBeforeMaghrib
  );
  const validFridayLead = [15, 30, 45, 60].includes(rawFridayLead) ? rawFridayLead : 30;
  const validCityId = isValidLibyanCityId(saved.cityId) ? saved.cityId : defaults.cityId;
  const validKahfTime = isValidHHMM(saved.fridayKahfTime)
    ? saved.fridayKahfTime
    : defaults.fridayKahfTime;
  const validDuhaCustomTime = isValidHHMM(saved.duhaCustomTime)
    ? saved.duhaCustomTime
    : defaults.duhaCustomTime;
  const validQiyamCustomTime = isValidHHMM(saved.qiyamCustomTime)
    ? saved.qiyamCustomTime
    : defaults.qiyamCustomTime;
  const validWhiteDaysEveTime = isValidHHMM(saved.whiteDaysEveTime)
    ? saved.whiteDaysEveTime
    : defaults.whiteDaysEveTime;
  const validWhiteDaysMorningTime = isValidHHMM(saved.whiteDaysMorningTime)
    ? saved.whiteDaysMorningTime
    : defaults.whiteDaysMorningTime;
  const validDuhaMode: DuhaAlarmMode =
    saved.duhaMode === 'start' ||
    saved.duhaMode === 'best' ||
    saved.duhaMode === 'before_end_30' ||
    saved.duhaMode === 'custom'
      ? saved.duhaMode
      : defaults.duhaMode;
  const validQiyamMode: QiyamAlarmMode =
    saved.qiyamMode === 'last_third' ||
    saved.qiyamMode === 'before_fajr_60' ||
    saved.qiyamMode === 'before_fajr_30' ||
    saved.qiyamMode === 'custom'
      ? saved.qiyamMode
      : defaults.qiyamMode;
  const savedAlerts: Partial<Record<PrayerId, boolean>> =
    saved.prayerAlerts && typeof saved.prayerAlerts === 'object' ? saved.prayerAlerts : {};
  return {
    ...defaults,
    ...saved,
    cityId: validCityId,
    notificationsEnabled: Boolean(saved.notificationsEnabled),
    duhaMode: validDuhaMode,
    duhaCustomTime: validDuhaCustomTime,
    qiyamMode: validQiyamMode,
    qiyamCustomTime: validQiyamCustomTime,
    whiteDaysEveTime: validWhiteDaysEveTime,
    whiteDaysMorningTime: validWhiteDaysMorningTime,
    fridayDuaMinutesBeforeMaghrib: validFridayLead,
    fridayKahfTime: validKahfTime,
    prayerAlerts: {
      fajr: typeof savedAlerts.fajr === 'boolean' ? savedAlerts.fajr : defaults.prayerAlerts.fajr,
      sunrise:
        typeof savedAlerts.sunrise === 'boolean'
          ? savedAlerts.sunrise
          : defaults.prayerAlerts.sunrise,
      dhuhr:
        typeof savedAlerts.dhuhr === 'boolean' ? savedAlerts.dhuhr : defaults.prayerAlerts.dhuhr,
      asr: typeof savedAlerts.asr === 'boolean' ? savedAlerts.asr : defaults.prayerAlerts.asr,
      maghrib:
        typeof savedAlerts.maghrib === 'boolean'
          ? savedAlerts.maghrib
          : defaults.prayerAlerts.maghrib,
      isha: typeof savedAlerts.isha === 'boolean' ? savedAlerts.isha : defaults.prayerAlerts.isha,
    },
    customAdhkarReminders:
      saved.customAdhkarReminders !== undefined
        ? sanitizeCustomReminders(saved.customAdhkarReminders)
        : defaults.customAdhkarReminders,
  };
}

function getInitialDailyProgress(): DailyProgressState {
  const today = getLibyaDateKey();
  const saved = readJson<DailyProgressState | null>(STORAGE_KEYS.daily, null);
  if (!saved || saved.dateKey !== today || !saved.counts || typeof saved.counts !== 'object') {
    return { dateKey: today, counts: {} };
  }
  const cleanCounts: Record<string, number> = {};
  for (const [itemId, val] of Object.entries(saved.counts)) {
    const item = HISN_ITEM_BY_ID[itemId];
    if (!item) continue;
    const safeVal = Math.min(item.count, toSafeNonNegInt(val, 0));
    if (safeVal > 0) {
      cleanCounts[itemId] = safeVal;
    }
  }
  return {
    dateKey: today,
    counts: cleanCounts,
  };
}

function getInitialFavorites(): string[] {
  const saved = readJson<unknown>(STORAGE_KEYS.favorites, []);
  if (!Array.isArray(saved)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of saved) {
    if (typeof id === 'string' && HISN_CHAPTER_BY_ID[id] && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function getInitialTasbeeh(): TasbeehState {
  const today = getLibyaDateKey();
  const defaults: TasbeehState = {
    dateKey: today,
    selectedFormulaId: DEFAULT_TASBEEH_FORMULAS[0].id,
    currentCount: 0,
    target: 33,
    todayTotal: 0,
    lifetimeTotal: 0,
    customFormulas: [],
  };
  const saved = readJson<Partial<TasbeehState> | null>(STORAGE_KEYS.tasbeeh, null);
  if (!saved || typeof saved !== 'object') return defaults;
  const isSameDay = saved.dateKey === today;
  const targetVal = Number(saved.target ?? 33);
  const cleanCustomFormulas: TasbeehFormula[] = Array.isArray(saved.customFormulas)
    ? saved.customFormulas
        .filter(
          (f): f is TasbeehFormula =>
            Boolean(f) &&
            typeof f === 'object' &&
            typeof f.id === 'string' &&
            typeof f.text === 'string' &&
            f.text.trim().length > 0
        )
        .map((f) => ({
          id: f.id,
          text: f.text.trim().slice(0, 140),
          virtue: typeof f.virtue === 'string' ? f.virtue : 'ذكر مضاف شخصياً للسبحة.',
          defaultTarget: 33,
          isCustom: true,
        }))
    : [];
  const allIds = new Set([
    ...DEFAULT_TASBEEH_FORMULAS.map((f) => f.id),
    ...cleanCustomFormulas.map((f) => f.id),
  ]);
  const selectedId =
    typeof saved.selectedFormulaId === 'string' && allIds.has(saved.selectedFormulaId)
      ? saved.selectedFormulaId
      : defaults.selectedFormulaId;
  return {
    ...defaults,
    dateKey: today,
    selectedFormulaId: selectedId,
    todayTotal: isSameDay ? toSafeNonNegInt(saved.todayTotal, 0) : 0,
    lifetimeTotal: toSafeNonNegInt(saved.lifetimeTotal, 0),
    currentCount: toSafeNonNegInt(saved.currentCount, 0),
    target: targetVal === 33 || targetVal === 100 || targetVal === 0 ? targetVal : 33,
    customFormulas: cleanCustomFormulas,
  };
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

export function useAdhkarStore(enableSecondTicker = true) {
  const [settings, setSettings] = useState<UserSettings>(getInitialSettings);
  const [reminders, setReminders] = useState<ReminderSettings>(getInitialReminders);
  const [daily, setDaily] = useState<DailyProgressState>(getInitialDailyProgress);
  const [favoriteChapterIds, setFavoriteChapterIds] = useState<string[]>(getInitialFavorites);
  const [tasbeeh, setTasbeeh] = useState<TasbeehState>(getInitialTasbeeh);
  const [now, setNow] = useState<Date>(() => new Date());
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermStatus>(
    () => {
      if (Capacitor.isNativePlatform()) return 'prompt';
      const browserPerm = getBrowserNotificationPermission();
      if (browserPerm === 'granted') return 'granted';
      if (browserPerm === 'denied') return 'denied';
      if (browserPerm === 'default') return 'prompt';
      return 'unsupported';
    }
  );
  const [exactAlarmStatus, setExactAlarmStatus] = useState<ExactAlarmStatus>('unsupported');
  const [scheduledNotificationsCount, setScheduledNotificationsCount] = useState<number>(0);

  const activeAccentHex = useMemo(
    () => (ACCENT_THEMES.find((t) => t.id === settings.accentColor) ?? ACCENT_THEMES[0]).primary,
    [settings.accentColor]
  );

  // Check native/browser notification permission and exact-alarm status on mount & resume
  useEffect(() => {
    let active = true;
    const refreshPermissions = async () => {
      const [perm, exact] = await Promise.all([
        checkSystemNotificationPermission(),
        checkExactAlarmSetting(),
      ]);
      if (!active) return;
      setNotificationPermission(perm);
      setExactAlarmStatus(exact);
    };
    refreshPermissions();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshPermissions();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sync dark mode + 6-color CSS variables + native SystemBars icon contrast
  useEffect(() => {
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

    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders));
    } catch {
      // Ignore quota errors
    }
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.daily, JSON.stringify(daily));
    } catch {
      // Ignore quota errors
    }
  }, [daily]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteChapterIds));
    } catch {
      // Ignore quota errors
    }
  }, [favoriteChapterIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasbeeh, JSON.stringify(tasbeeh));
    } catch {
      // Ignore quota errors
    }
  }, [tasbeeh]);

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
  const libyaWeekdayIdx = useMemo(() => getLibyaWeekdayIndex(now), [libyaParts.dateKey]);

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

  // Minute-stable daily prayer list & Duha snapshot for the once-per-minute alarm checker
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
      if (reminders.soundEnabled) {
        playSereneChime();
      }
      triggerHaptic([140, 90, 140, 90, 220], settings.hapticsEnabled);
      if (!Capacitor.isNativePlatform() && reminders.notificationsEnabled && !alarm.isTest) {
        sendBrowserNotification(
          formatDigits(alarm.title, settings.useArabicDigits),
          formatDigits(alarm.body, settings.useArabicDigits)
        );
      }
    },
    [
      reminders.notificationsEnabled,
      reminders.soundEnabled,
      settings.hapticsEnabled,
      settings.useArabicDigits,
    ]
  );

  // Sync rolling 7-day scheduled native notifications (debounced) whenever settings/date/permission change
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;

    const runSync = async () => {
      if (!reminders.notificationsEnabled || notificationPermission !== 'granted') {
        await cancelScheduledNativeNotifications();
        if (active) setScheduledNotificationsCount(0);
        return;
      }
      const count = await syncNativeNotifications(reminders, {
        useArabicDigits: settings.useArabicDigits,
        accentHex: activeAccentHex,
      });
      if (active) {
        setScheduledNotificationsCount(count);
      }
    };

    const timerId = window.setTimeout(runSync, 350);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && reminders.notificationsEnabled) {
        runSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    activeAccentHex,
    exactAlarmStatus,
    libyaParts.dateKey,
    notificationPermission,
    reminders,
    settings.useArabicDigits,
  ]);

  const setNotificationsEnabled = useCallback(
    async (
      enabled: boolean
    ): Promise<{
      enabled: boolean;
      permission: NotificationPermStatus;
      scheduledCount: number;
    }> => {
      if (!enabled) {
        setReminders((prev) => ({ ...prev, notificationsEnabled: false }));
        await cancelScheduledNativeNotifications();
        setScheduledNotificationsCount(0);
        return {
          enabled: false,
          permission: notificationPermission,
          scheduledCount: 0,
        };
      }

      const perm = await requestSystemNotificationPermission();
      setNotificationPermission(perm);

      if (perm !== 'granted') {
        setReminders((prev) => ({ ...prev, notificationsEnabled: false }));
        await cancelScheduledNativeNotifications();
        setScheduledNotificationsCount(0);
        return { enabled: false, permission: perm, scheduledCount: 0 };
      }

      const nextReminders: ReminderSettings = {
        ...reminders,
        notificationsEnabled: true,
      };
      setReminders((prev) => ({ ...prev, notificationsEnabled: true }));

      if (Capacitor.isNativePlatform()) {
        const exact = await checkExactAlarmSetting();
        setExactAlarmStatus(exact);
        const count = await syncNativeNotifications(nextReminders, {
          useArabicDigits: settings.useArabicDigits,
          accentHex: activeAccentHex,
        });
        setScheduledNotificationsCount(count);
        return { enabled: true, permission: perm, scheduledCount: count };
      }

      return { enabled: true, permission: perm, scheduledCount: 0 };
    },
    [activeAccentHex, notificationPermission, reminders, settings.useArabicDigits]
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
    if (
      status === 'granted' &&
      reminders.notificationsEnabled &&
      notificationPermission === 'granted'
    ) {
      const count = await syncNativeNotifications(reminders, {
        useArabicDigits: settings.useArabicDigits,
        accentHex: activeAccentHex,
      });
      setScheduledNotificationsCount(count);
    }
    return status;
  }, [activeAccentHex, notificationPermission, reminders, settings.useArabicDigits]);

  // Check Libya alarms strictly once per minute change (or settings/city change) — never per second
  useEffect(() => {
    const rawFired = readJson<Record<string, string>>(STORAGE_KEYS.firedAlarms, {});
    const firedMap: Record<string, string> = {};
    let updatedFired = false;

    // Prune stale entries from previous days so localStorage never grows unboundedly
    for (const [k, dateVal] of Object.entries(rawFired)) {
      if (dateVal === libyaParts.dateKey) {
        firedMap[k] = dateVal;
      } else {
        updatedFired = true;
      }
    }

    const nowMin = libyaParts.hour * 60 + libyaParts.minute;
    const cityKey = alarmPrayerSnapshot.city.id;

    const hasFired = (key: string) => firedMap[key] === libyaParts.dateKey;
    const markFired = (key: string) => {
      firedMap[key] = libyaParts.dateKey;
      updatedFired = true;
    };

    // 1. Check the 6 Prayer Alarms (scoped by city so changing city never suppresses alerts)
    for (const p of alarmPrayerSnapshot.prayers) {
      const fireKey = `prayer_${cityKey}_${p.id}`;
      if (reminders.prayerAlerts[p.id] && nowMin === p.minutes && !hasFired(fireKey)) {
        markFired(fireKey);
        fireAlarm({
          kind: 'prayer',
          title: `حان الآن موعد ${p.name}`,
          body: `دخل وقت ${p.name} بتوقيت ليبيا (${alarmPrayerSnapshot.city.name}) الساعة ${p.time12h}.`,
          timeLabel: p.time12h,
        });
      }
    }

    // 2. Check Duha Prayer Alarm
    if (reminders.duhaEnabled) {
      const duhaTargetMin = parseHHMMToMinutes(resolvedDuhaHHMM);
      const fireKey = `duha_${cityKey}_${resolvedDuhaHHMM}`;
      if (nowMin === duhaTargetMin && !hasFired(fireKey)) {
        markFired(fireKey);
        const duhaTime12h = formatMinutesTo12h(duhaTargetMin);
        fireAlarm({
          kind: 'duha',
          title: 'حان وقت صلاة الضحى',
          body: `دخل وقت منبّه صلاة الضحى بتوقيت ليبيا (${alarmDuhaSnapshot.city.name}) الساعة ${duhaTime12h}. يستمر وقت الضحى حتى ${alarmDuhaSnapshot.endLabel} (قبل الظهر بـ 10 دقائق).`,
          timeLabel: duhaTime12h,
        });
      }
    }

    // 3. Check Qiyam al-Layl Alarm
    if (reminders.qiyamEnabled) {
      const targetMin = parseHHMMToMinutes(resolvedQiyamHHMM);
      const fireKey = `qiyam_${cityKey}_${resolvedQiyamHHMM}`;
      if (nowMin === targetMin && !hasFired(fireKey)) {
        markFired(fireKey);
        const qiyamTime12h = formatMinutesTo12h(targetMin);
        fireAlarm({
          kind: 'qiyam',
          title: 'حان وقت قيام الليل',
          body: `دخل وقت منبّه قيام الليل بتوقيت ليبيا (${qiyamSchedule.city.name}). يُستحب الدعاء والاستغفار وصلاة الوتر قبل الفجر (${qiyamSchedule.fajrLabel}).`,
          timeLabel: qiyamTime12h,
        });
      }
    }

    // 4. Check White Days Alarm
    if (reminders.whiteDaysEnabled) {
      if (reminders.whiteDaysNotifyEve && whiteDaysInfo.isTodayEveOfWhiteDays) {
        const eveTargetMin = parseHHMMToMinutes(reminders.whiteDaysEveTime);
        const eveFireKey = `white_days_eve_${reminders.whiteDaysEveTime}`;
        if (nowMin === eveTargetMin && !hasFired(eveFireKey)) {
          markFired(eveFireKey);
          fireAlarm({
            kind: 'white_days',
            title: 'تذكير بصيام الأيام البيض غداً',
            body: `غداً يبدأ أول الأيام البيض (13، 14، 15 من ${whiteDaysInfo.monthNameAr}). لا تنسَ تبييت نية الصيام الليلة.`,
            timeLabel: formatMinutesTo12h(eveTargetMin),
          });
        }
      }

      if (reminders.whiteDaysNotifyDays && whiteDaysInfo.isTodayWhiteDay) {
        const morningTargetMin = parseHHMMToMinutes(reminders.whiteDaysMorningTime);
        const dayFireKey = `white_days_day_${reminders.whiteDaysMorningTime}`;
        if (nowMin === morningTargetMin && !hasFired(dayFireKey)) {
          markFired(dayFireKey);
          fireAlarm({
            kind: 'white_days',
            title: whiteDaysInfo.headline,
            body: `اليوم هو ${whiteDaysInfo.todayHijri.day} من ${whiteDaysInfo.todayHijri.monthNameAr} بتوقيت ليبيا. صيام ثلاثة أيام من كل شهر كصيام الدهر.`,
            timeLabel: formatMinutesTo12h(morningTargetMin),
          });
        }
      }
    }

    // 5. Check Custom Daily Adhkar Reminders
    for (const item of reminders.customAdhkarReminders) {
      if (!item.enabled) continue;
      const targetMin = parseHHMMToMinutes(item.timeHHMM);
      const fireKey = `custom_dhikr_${item.id}_${item.timeHHMM}`;
      if (nowMin === targetMin && !hasFired(fireKey)) {
        const chapter = HISN_CHAPTER_BY_ID[item.chapterId];
        if (!chapter) continue;
        markFired(fireKey);
        const time12h = formatMinutesTo12h(targetMin);
        fireAlarm({
          kind: 'custom_dhikr',
          chapterId: chapter.id,
          title: `حان موعد ${chapter.title}`,
          body: item.note
            ? `${item.note} — تذكير يومي مجدول في «أذكار الأوابين» الساعة ${time12h} بتوقيت ليبيا.`
            : `تذكير يومي مجدول لقراءة ${chapter.title} الساعة ${time12h} بتوقيت ليبيا.`,
          timeLabel: time12h,
        });
      }
    }

    // 6. Check Sunday & Wednesday Fasting Reminder (10 minutes before Isha — Libya Time)
    if (reminders.monThuFastingEnabled && (libyaWeekdayIdx === 0 || libyaWeekdayIdx === 3)) {
      const ishaEntry = alarmPrayerSnapshot.prayers.find((p) => p.id === 'isha');
      if (ishaEntry) {
        const targetMin = (ishaEntry.minutes - 10 + 1440) % 1440;
        const fireKey = `mon_thu_fasting_${cityKey}_${libyaWeekdayIdx}`;
        if (nowMin === targetMin && !hasFired(fireKey)) {
          markFired(fireKey);
          const fastingDayName = libyaWeekdayIdx === 0 ? 'الاثنين' : 'الخميس';
          const alertTime12h = formatMinutesTo12h(targetMin);
          fireAlarm({
            kind: 'mon_thu_fasting',
            title: `تذكير بصيام يوم ${fastingDayName} غداً`,
            body: `تبقّى 10 دقائق على صلاة العشاء (${ishaEntry.time12h}) في ${alarmPrayerSnapshot.city.name} بتوقيت ليبيا. لا تنسَ تبييت نية صيام يوم ${fastingDayName} اغتناماً لسنة النبي ﷺ.`,
            timeLabel: alertTime12h,
          });
        }
      }
    }

    // 7. Check Friday Last-Hour Dua Reminder (Before Maghrib — Libya Time)
    if (reminders.fridayDuaEnabled && libyaWeekdayIdx === 5) {
      const maghribEntry = alarmPrayerSnapshot.prayers.find((p) => p.id === 'maghrib');
      if (maghribEntry) {
        const leadMins = reminders.fridayDuaMinutesBeforeMaghrib || 30;
        const targetMin = (maghribEntry.minutes - leadMins + 1440) % 1440;
        const fireKey = `friday_dua_${cityKey}_${leadMins}`;
        if (nowMin === targetMin && !hasFired(fireKey)) {
          markFired(fireKey);
          const alertTime12h = formatMinutesTo12h(targetMin);
          fireAlarm({
            kind: 'friday_dua',
            chapterId: 'ts-6-istighfar-tawbah',
            title: 'ساعة الاستجابة قبل مغرب الجمعة',
            body: `تبقّى ${leadMins} دقيقة على صلاة المغرب (${maghribEntry.time12h}) بتوقيت ليبيا (${alarmPrayerSnapshot.city.name}). هذا وقت يُرجى فيه استجابة الدعاء، فأكثر من الدعاء والذكر والتوبة.`,
            timeLabel: alertTime12h,
          });
        }
      }
    }

    // 8. Check Friday Surah Al-Kahf Reminder (Every Friday at 11:00 AM — Libya Time)
    if (reminders.fridayKahfEnabled && libyaWeekdayIdx === 5) {
      const kahfHHMM = reminders.fridayKahfTime || '11:00';
      const targetMin = parseHHMMToMinutes(kahfHHMM);
      const fireKey = `friday_kahf_${kahfHHMM}`;
      if (nowMin === targetMin && !hasFired(fireKey)) {
        markFired(fireKey);
        const alertTime12h = formatMinutesTo12h(targetMin);
        fireAlarm({
          kind: 'friday_kahf',
          title: 'تذكير بقراءة سورة الكهف',
          body: `جمعة مباركة! حان موعد التذكير الأسبوعي بقراءة سورة الكهف الساعة ${alertTime12h} بتوقيت ليبيا (${alarmPrayerSnapshot.city.name}) لتنال النور ما بين الجمعتين.`,
          timeLabel: alertTime12h,
        });
      }
    }

    if (updatedFired) {
      try {
        localStorage.setItem(STORAGE_KEYS.firedAlarms, JSON.stringify(firedMap));
      } catch {
        // Ignore
      }
    }
  }, [
    libyaMinuteKey,
    libyaParts.dateKey,
    libyaParts.hour,
    libyaParts.minute,
    libyaWeekdayIdx,
    alarmPrayerSnapshot,
    alarmDuhaSnapshot,
    reminders,
    resolvedDuhaHHMM,
    resolvedQiyamHHMM,
    qiyamSchedule.city.name,
    qiyamSchedule.fajrLabel,
    whiteDaysInfo,
    fireAlarm,
  ]);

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
      if (!HISN_CHAPTER_BY_ID[chapterId] || !/^\d{2}:\d{2}$/.test(timeHHMM)) return;
      const newReminder: CustomAdhkarReminder = {
        id: `custom-dhikr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        chapterId,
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
      setReminders((prev) => ({
        ...prev,
        customAdhkarReminders: prev.customAdhkarReminders.map((item) => {
          if (item.id !== id) return item;
          const nextChapterId =
            patch.chapterId && HISN_CHAPTER_BY_ID[patch.chapterId]
              ? patch.chapterId
              : item.chapterId;
          const nextTime =
            patch.timeHHMM && /^\d{2}:\d{2}$/.test(patch.timeHHMM)
              ? patch.timeHHMM
              : item.timeHHMM;
          return {
            ...item,
            ...patch,
            chapterId: nextChapterId,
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
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const toggleFeedbackMuted = useCallback(() => {
    setSettings((prev) => ({ ...prev, feedbackMuted: !prev.feedbackMuted }));
  }, []);

  const updateReminders = useCallback((patch: Partial<ReminderSettings>) => {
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
    setDaily((prev) => {
      const nextCounts = { ...prev.counts };
      delete nextCounts[itemId];
      return { ...prev, counts: nextCounts };
    });
  }, []);

  const resetChapter = useCallback((chapterId: string) => {
    const chapter = HISN_CHAPTER_BY_ID[chapterId];
    if (!chapter) return;
    setDaily((prev) => {
      const nextCounts = { ...prev.counts };
      for (const item of chapter.items) {
        delete nextCounts[item.id];
      }
      return { ...prev, counts: nextCounts };
    });
  }, []);

  const toggleFavoriteChapter = useCallback((chapterId: string) => {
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
    setTasbeeh((prev) => ({
      ...prev,
      selectedFormulaId: formulaId,
      currentCount: 0,
    }));
  }, []);

  const setTasbeehTarget = useCallback((target: number) => {
    setTasbeeh((prev) => ({ ...prev, target }));
  }, []);

  const resetTasbeehCurrent = useCallback(() => {
    setTasbeeh((prev) => ({ ...prev, currentCount: 0 }));
  }, []);

  const resetTasbeehAll = useCallback(() => {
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
