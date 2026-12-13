import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import {
  allocateCustomReminderSlot,
  buildScheduledNotificationPlan,
  CHANNEL_SILENT_ID,
  CHANNEL_SOUND_ID,
  computeDeterministicNotificationId,
  type CustomAdhkarScheduleItem,
  isAlarmStale,
  MAX_SCHEDULED_NOTIFICATIONS,
  type NotificationExtra,
  type ReminderScheduleInput,
  ROLLING_DAYS,
  type ScheduledNotificationPlanItem,
  stableStringHash32,
  TEST_NOTIFICATION_ID,
} from './notificationPlanner';
import { formatDigits } from './themeAndDigits';

export {
  allocateCustomReminderSlot,
  buildScheduledNotificationPlan,
  CHANNEL_SILENT_ID,
  CHANNEL_SOUND_ID,
  computeDeterministicNotificationId,
  type CustomAdhkarScheduleItem,
  isAlarmStale,
  MAX_SCHEDULED_NOTIFICATIONS,
  type NotificationExtra,
  type ReminderScheduleInput,
  ROLLING_DAYS,
  type ScheduledNotificationPlanItem,
  stableStringHash32,
  TEST_NOTIFICATION_ID,
};

export type NotificationPermStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ExactAlarmStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface NativeNotificationStatusSnapshot {
  notificationPermission: NotificationPermStatus;
  exactAlarmStatus: ExactAlarmStatus;
  ignoringBatteryOptimizations: boolean | null;
  workScheduled: boolean;
  scheduledCount: number;
  usedExactAlarms: boolean;
  lastSyncAtMs: number;
}

export interface NativeSyncResult {
  ok: boolean;
  scheduledCount: number;
  permissionGranted: boolean;
  exactAlarmsGranted: boolean;
  usedExactAlarms: boolean;
  workScheduled: boolean;
  error?: string;
}

export interface ForegroundAlarmPayload {
  id: number;
  kind: string;
  title: string;
  body: string;
  timeLabel: string;
  chapterId?: string;
  tab?: 'prayer' | 'azkar';
  scheduledAtMs?: number;
}

interface RawStatusPayload {
  notificationPermission?: string;
  exactAlarmStatus?: string;
  ignoringBatteryOptimizations?: boolean;
  workScheduled?: boolean;
  scheduledCount?: number;
  usedExactAlarms?: boolean;
  lastSyncAtMs?: number;
}

interface AzkarNativePluginInterface {
  getStatus(): Promise<RawStatusPayload>;
  requestNotificationPermission(): Promise<{ status?: string }>;
  syncNotifications(): Promise<{
    ok?: boolean;
    scheduledCount?: number;
    permissionGranted?: boolean;
    exactAlarmsGranted?: boolean;
    usedExactAlarms?: boolean;
    workScheduled?: boolean;
    error?: string;
  }>;
  cancelNotifications(): Promise<void>;
  sendTestNotification(options: {
    title: string;
    body: string;
    soundEnabled: boolean;
    accentHex: string;
  }): Promise<{ sent?: boolean }>;
  openExactAlarmSettings(): Promise<{ opened?: boolean; exactAlarmStatus?: string }>;
  openNotificationSettings(): Promise<{ opened?: boolean }>;
  openBatteryOptimizationSettings(): Promise<{
    opened?: boolean;
    ignoringBatteryOptimizations?: boolean;
  }>;
  addListener(
    eventName: 'notificationTap',
    listenerFunc: (data: { kind?: string; chapterId?: string; tab?: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'alarmFired',
    listenerFunc: (data: {
      id?: number;
      kind?: string;
      title?: string;
      body?: string;
      timeLabel?: string;
      chapterId?: string;
      tab?: string;
      scheduledAtMs?: number;
    }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'appResumed',
    listenerFunc: (data: RawStatusPayload) => void
  ): Promise<PluginListenerHandle>;
}

const AzkarNative = registerPlugin<AzkarNativePluginInterface>('AzkarNative');

let syncQueue: Promise<unknown> = Promise.resolve();

function enqueueOperation<T>(op: () => Promise<T>): Promise<T> {
  const next = syncQueue.then(op, op);
  syncQueue = next.catch(() => {});
  return next;
}

function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function normalizePermStatus(raw: string | undefined): NotificationPermStatus {
  if (raw === 'granted') return 'granted';
  if (raw === 'denied') return 'denied';
  if (raw === 'prompt') return 'prompt';
  return 'unsupported';
}

function normalizeExactStatus(raw: string | undefined): ExactAlarmStatus {
  if (raw === 'granted') return 'granted';
  if (raw === 'denied') return 'denied';
  if (raw === 'prompt') return 'prompt';
  return 'unsupported';
}

function normalizeStatusSnapshot(raw: RawStatusPayload | null | undefined): NativeNotificationStatusSnapshot {
  if (!raw || !isNativeAndroid()) {
    return {
      notificationPermission: 'unsupported',
      exactAlarmStatus: 'unsupported',
      ignoringBatteryOptimizations: null,
      workScheduled: false,
      scheduledCount: 0,
      usedExactAlarms: false,
      lastSyncAtMs: 0,
    };
  }
  return {
    notificationPermission: normalizePermStatus(raw.notificationPermission),
    exactAlarmStatus: normalizeExactStatus(raw.exactAlarmStatus),
    ignoringBatteryOptimizations:
      typeof raw.ignoringBatteryOptimizations === 'boolean'
        ? raw.ignoringBatteryOptimizations
        : null,
    workScheduled: Boolean(raw.workScheduled),
    scheduledCount: typeof raw.scheduledCount === 'number' ? raw.scheduledCount : 0,
    usedExactAlarms: Boolean(raw.usedExactAlarms),
    lastSyncAtMs: typeof raw.lastSyncAtMs === 'number' ? raw.lastSyncAtMs : 0,
  };
}

export async function getNativeNotificationStatus(): Promise<NativeNotificationStatusSnapshot> {
  if (!isNativeAndroid()) {
    return normalizeStatusSnapshot(null);
  }
  try {
    const raw = await AzkarNative.getStatus();
    return normalizeStatusSnapshot(raw);
  } catch {
    return normalizeStatusSnapshot(null);
  }
}

export async function checkSystemNotificationPermission(): Promise<NotificationPermStatus> {
  const snap = await getNativeNotificationStatus();
  return snap.notificationPermission;
}

export async function requestSystemNotificationPermission(): Promise<NotificationPermStatus> {
  if (!isNativeAndroid()) {
    return 'unsupported';
  }
  try {
    const res = await AzkarNative.requestNotificationPermission();
    return normalizePermStatus(res.status);
  } catch {
    return 'denied';
  }
}

export async function checkExactAlarmSetting(): Promise<ExactAlarmStatus> {
  const snap = await getNativeNotificationStatus();
  return snap.exactAlarmStatus;
}

export async function openExactAlarmSettings(): Promise<ExactAlarmStatus> {
  if (!isNativeAndroid()) {
    return 'unsupported';
  }
  try {
    const res = await AzkarNative.openExactAlarmSettings();
    return normalizeExactStatus(res.exactAlarmStatus);
  } catch {
    return checkExactAlarmSetting();
  }
}

export async function openSystemNotificationSettings(): Promise<boolean> {
  if (!isNativeAndroid()) {
    return false;
  }
  try {
    const res = await AzkarNative.openNotificationSettings();
    return Boolean(res.opened);
  } catch {
    return false;
  }
}

export async function openBatteryOptimizationSettings(): Promise<boolean> {
  if (!isNativeAndroid()) {
    return false;
  }
  try {
    const res = await AzkarNative.openBatteryOptimizationSettings();
    return Boolean(res.opened);
  } catch {
    return false;
  }
}

export function cancelScheduledNativeNotifications(): Promise<void> {
  if (!isNativeAndroid()) {
    return Promise.resolve();
  }
  return enqueueOperation(async () => {
    try {
      await AzkarNative.cancelNotifications();
    } catch {
      // Ignore native cancel failures
    }
  });
}

export function syncNativeNotifications(): Promise<NativeSyncResult> {
  if (!isNativeAndroid()) {
    return Promise.resolve({
      ok: false,
      scheduledCount: 0,
      permissionGranted: false,
      exactAlarmsGranted: false,
      usedExactAlarms: false,
      workScheduled: false,
      error: 'unsupported',
    });
  }
  return enqueueOperation(async () => {
    try {
      const res = await AzkarNative.syncNotifications();
      return {
        ok: Boolean(res.ok),
        scheduledCount: typeof res.scheduledCount === 'number' ? res.scheduledCount : 0,
        permissionGranted: Boolean(res.permissionGranted),
        exactAlarmsGranted: Boolean(res.exactAlarmsGranted),
        usedExactAlarms: Boolean(res.usedExactAlarms),
        workScheduled: Boolean(res.workScheduled),
        error: typeof res.error === 'string' ? res.error : undefined,
      };
    } catch (err) {
      return {
        ok: false,
        scheduledCount: 0,
        permissionGranted: false,
        exactAlarmsGranted: false,
        usedExactAlarms: false,
        workScheduled: false,
        error: err instanceof Error ? err.message : 'Native sync failed',
      };
    }
  });
}

export function sendTestSystemNotification(options: {
  soundEnabled: boolean;
  accentHex: string;
  useArabicDigits: boolean;
}): Promise<boolean> {
  if (!isNativeAndroid()) {
    return Promise.resolve(false);
  }
  const title = formatDigits('أذكار الأوابين', options.useArabicDigits);
  const body = formatDigits(
    'الإشعارات تعمل بنجاح! ستصلك تنبيهات الصلاة والأذكار في أوقاتها بإذن الله.',
    options.useArabicDigits
  );

  return enqueueOperation(async () => {
    try {
      const res = await AzkarNative.sendTestNotification({
        title,
        body,
        soundEnabled: options.soundEnabled,
        accentHex: options.accentHex,
      });
      return Boolean(res.sent);
    } catch {
      return false;
    }
  });
}

export function registerNotificationTapListener(
  onAction: (extra: NotificationExtra) => void
): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }
  let cancelled = false;
  let handle: PluginListenerHandle | null = null;

  AzkarNative.addListener('notificationTap', (event) => {
    const kind = typeof event?.kind === 'string' ? event.kind : 'general';
    const chapterId = typeof event?.chapterId === 'string' ? event.chapterId : undefined;
    const tab = event?.tab === 'prayer' || event?.tab === 'azkar' ? event.tab : undefined;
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

export function registerForegroundAlarmListener(
  onAlarm: (payload: ForegroundAlarmPayload) => void
): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }
  let cancelled = false;
  let handle: PluginListenerHandle | null = null;

  AzkarNative.addListener('alarmFired', (event) => {
    if (!event) return;
    onAlarm({
      id: typeof event.id === 'number' ? event.id : 0,
      kind: typeof event.kind === 'string' ? event.kind : 'prayer',
      title: typeof event.title === 'string' ? event.title : 'أذكار الأوابين',
      body: typeof event.body === 'string' ? event.body : '',
      timeLabel: typeof event.timeLabel === 'string' ? event.timeLabel : '',
      chapterId: typeof event.chapterId === 'string' ? event.chapterId : undefined,
      tab: event.tab === 'prayer' || event.tab === 'azkar' ? event.tab : undefined,
      scheduledAtMs:
        typeof event.scheduledAtMs === 'number' ? event.scheduledAtMs : undefined,
    });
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

export function registerNativeResumeListener(
  onResume: (snapshot: NativeNotificationStatusSnapshot) => void
): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }
  let cancelled = false;
  let handle: PluginListenerHandle | null = null;

  AzkarNative.addListener('appResumed', (event) => {
    onResume(normalizeStatusSnapshot(event));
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
