import {
  DEFAULT_TASBEEH_FORMULAS,
  HISN_CHAPTER_BY_ID,
  HISN_ITEM_BY_ID,
  type TasbeehFormula,
} from '../data/azkarData';
import {
  getLibyaDateKey,
  getLibyanCityById,
  isValidLibyanCityId,
  type PrayerId,
} from '../utils/libyaTime';
import { ACCENT_THEMES, type AccentColorId } from '../utils/themeAndDigits';
import {
  APP_ID,
  APP_VERSION,
  BACKUP_SCHEMA_VERSION,
  MAX_BACKUP_BYTES,
} from './storageKeys';
import type {
  BackupPayloadV1,
  BackupValidationResult,
  CityMetaSnapshot,
  CustomAdhkarReminder,
  DailyProgressState,
  DuhaAlarmMode,
  PersistedAppState,
  QiyamAlarmMode,
  ReminderSettings,
  TasbeehState,
  ThemeMode,
  UserSettings,
} from './types';

const PRAYER_IDS: PrayerId[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const VALID_FRIDAY_LEADS = [15, 30, 45, 60] as const;
const VALID_TASBEEH_TARGETS = [0, 33, 100] as const;
const MAX_SAFE_COUNTER = 100_000_000;

export const DEFAULT_CUSTOM_ADHKAR_REMINDERS: CustomAdhkarReminder[] = [
  {
    id: 'preset-morning',
    chapterId: 'dn-2-morning',
    chapterTitle: HISN_CHAPTER_BY_ID['dn-2-morning']?.title ?? 'أذكار الصباح',
    timeHHMM: '06:30',
    enabled: false,
    note: 'افتتاح اليوم بالذكر والحفظ',
  },
  {
    id: 'preset-evening',
    chapterId: 'dn-3-evening',
    chapterTitle: HISN_CHAPTER_BY_ID['dn-3-evening']?.title ?? 'أذكار المساء',
    timeHHMM: '17:30',
    enabled: false,
    note: 'التحصين عند المساء',
  },
  {
    id: 'preset-istighfar',
    chapterId: 'ts-6-istighfar-tawbah',
    chapterTitle: HISN_CHAPTER_BY_ID['ts-6-istighfar-tawbah']?.title ?? 'الاستغفار والتوبة',
    timeHHMM: '22:00',
    enabled: false,
    note: 'ختام اليوم بالاستغفار والتوبة',
  },
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isValidHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function toSafeNonNegInt(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
}

export function getDefaultSettings(prefersDark = false): UserSettings {
  return {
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
}

export function getDefaultReminders(): ReminderSettings {
  return {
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
    customAdhkarReminders: DEFAULT_CUSTOM_ADHKAR_REMINDERS.map((r) => ({ ...r })),
    soundEnabled: true,
  };
}

export function getDefaultDailyProgress(today = getLibyaDateKey()): DailyProgressState {
  return { dateKey: today, counts: {} };
}

export function getDefaultTasbeeh(today = getLibyaDateKey()): TasbeehState {
  return {
    dateKey: today,
    selectedFormulaId: DEFAULT_TASBEEH_FORMULAS[0].id,
    currentCount: 0,
    target: 33,
    todayTotal: 0,
    lifetimeTotal: 0,
    customFormulas: [],
  };
}

export function buildCityMeta(cityId: string): CityMetaSnapshot {
  const city = getLibyanCityById(cityId);
  return {
    id: city.id,
    name: city.name,
    lat: city.lat,
    lng: city.lng,
  };
}

export function enrichCustomRemindersWithTitles(
  items: CustomAdhkarReminder[]
): CustomAdhkarReminder[] {
  return items.map((item) => {
    const chapter = HISN_CHAPTER_BY_ID[item.chapterId];
    return {
      ...item,
      chapterTitle: chapter ? chapter.title : item.chapterTitle,
    };
  });
}

export function sanitizeSettings(raw: unknown, prefersDark = false): UserSettings {
  const defaults = getDefaultSettings(prefersDark);
  const saved = isPlainObject(raw) ? (raw as Partial<UserSettings>) : {};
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
    theme: validTheme,
    accentColor: validAccent,
    useArabicDigits: resolvedUseArabicDigits,
    digitsDefaultVersion: 2,
    fontScalePercent: Number.isFinite(rawScale)
      ? Math.round(Math.min(160, Math.max(80, rawScale)))
      : 100,
    sacredFont: saved.sacredFont === 'scheherazade' ? 'scheherazade' : 'amiri',
    lineHeightScale: Number.isFinite(rawLineHeight)
      ? Math.round(Math.min(2.9, Math.max(1.7, rawLineHeight)) * 100) / 100
      : 2.25,
    hapticsEnabled:
      typeof saved.hapticsEnabled === 'boolean' ? saved.hapticsEnabled : defaults.hapticsEnabled,
    feedbackMuted:
      typeof saved.feedbackMuted === 'boolean' ? saved.feedbackMuted : defaults.feedbackMuted,
    autoScrollNext:
      typeof saved.autoScrollNext === 'boolean' ? saved.autoScrollNext : defaults.autoScrollNext,
  };
}

export function sanitizeCustomReminders(raw: unknown): CustomAdhkarReminder[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_CUSTOM_ADHKAR_REMINDERS.map((r) => ({ ...r }));
  }
  const seenIds = new Set<string>();
  const result: CustomAdhkarReminder[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const chapterId = typeof item.chapterId === 'string' ? item.chapterId : '';
    const chapter = HISN_CHAPTER_BY_ID[chapterId];
    if (!id || !chapter || !isValidHHMM(item.timeHHMM) || seenIds.has(id)) continue;
    seenIds.add(id);
    const trimmedNote = typeof item.note === 'string' ? item.note.trim().slice(0, 80) : '';
    result.push({
      id,
      chapterId,
      chapterTitle: chapter.title,
      timeHHMM: item.timeHHMM,
      enabled: Boolean(item.enabled),
      ...(trimmedNote ? { note: trimmedNote } : {}),
    });
  }
  return result;
}

export function sanitizeReminders(raw: unknown): ReminderSettings {
  const defaults = getDefaultReminders();
  const saved = isPlainObject(raw) ? (raw as Partial<ReminderSettings>) : {};
  const rawFridayLead = Number(
    saved.fridayDuaMinutesBeforeMaghrib ?? defaults.fridayDuaMinutesBeforeMaghrib
  );
  const validFridayLead = VALID_FRIDAY_LEADS.includes(
    rawFridayLead as (typeof VALID_FRIDAY_LEADS)[number]
  )
    ? rawFridayLead
    : 30;
  const validCityId = isValidLibyanCityId(saved.cityId) ? saved.cityId : defaults.cityId;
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
  const savedAlerts: Partial<Record<PrayerId, boolean>> = isPlainObject(saved.prayerAlerts)
    ? (saved.prayerAlerts as Partial<Record<PrayerId, boolean>>)
    : {};

  return {
    cityId: validCityId,
    notificationsEnabled: Boolean(saved.notificationsEnabled),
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
    duhaEnabled:
      typeof saved.duhaEnabled === 'boolean' ? saved.duhaEnabled : defaults.duhaEnabled,
    duhaMode: validDuhaMode,
    duhaCustomTime: isValidHHMM(saved.duhaCustomTime)
      ? saved.duhaCustomTime
      : defaults.duhaCustomTime,
    qiyamEnabled:
      typeof saved.qiyamEnabled === 'boolean' ? saved.qiyamEnabled : defaults.qiyamEnabled,
    qiyamMode: validQiyamMode,
    qiyamCustomTime: isValidHHMM(saved.qiyamCustomTime)
      ? saved.qiyamCustomTime
      : defaults.qiyamCustomTime,
    whiteDaysEnabled:
      typeof saved.whiteDaysEnabled === 'boolean'
        ? saved.whiteDaysEnabled
        : defaults.whiteDaysEnabled,
    whiteDaysNotifyEve:
      typeof saved.whiteDaysNotifyEve === 'boolean'
        ? saved.whiteDaysNotifyEve
        : defaults.whiteDaysNotifyEve,
    whiteDaysNotifyDays:
      typeof saved.whiteDaysNotifyDays === 'boolean'
        ? saved.whiteDaysNotifyDays
        : defaults.whiteDaysNotifyDays,
    whiteDaysEveTime: isValidHHMM(saved.whiteDaysEveTime)
      ? saved.whiteDaysEveTime
      : defaults.whiteDaysEveTime,
    whiteDaysMorningTime: isValidHHMM(saved.whiteDaysMorningTime)
      ? saved.whiteDaysMorningTime
      : defaults.whiteDaysMorningTime,
    monThuFastingEnabled:
      typeof saved.monThuFastingEnabled === 'boolean'
        ? saved.monThuFastingEnabled
        : defaults.monThuFastingEnabled,
    fridayDuaEnabled:
      typeof saved.fridayDuaEnabled === 'boolean'
        ? saved.fridayDuaEnabled
        : defaults.fridayDuaEnabled,
    fridayDuaMinutesBeforeMaghrib: validFridayLead,
    fridayKahfEnabled:
      typeof saved.fridayKahfEnabled === 'boolean'
        ? saved.fridayKahfEnabled
        : defaults.fridayKahfEnabled,
    fridayKahfTime: isValidHHMM(saved.fridayKahfTime)
      ? saved.fridayKahfTime
      : defaults.fridayKahfTime,
    customAdhkarReminders:
      saved.customAdhkarReminders !== undefined
        ? sanitizeCustomReminders(saved.customAdhkarReminders)
        : defaults.customAdhkarReminders.map((r) => ({ ...r })),
    soundEnabled:
      typeof saved.soundEnabled === 'boolean' ? saved.soundEnabled : defaults.soundEnabled,
  };
}

export function sanitizeDailyProgress(
  raw: unknown,
  today = getLibyaDateKey()
): DailyProgressState {
  if (!isPlainObject(raw) || raw.dateKey !== today || !isPlainObject(raw.counts)) {
    return { dateKey: today, counts: {} };
  }
  const cleanCounts: Record<string, number> = {};
  for (const [itemId, val] of Object.entries(raw.counts)) {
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

export function sanitizeFavorites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of raw) {
    if (typeof id === 'string' && HISN_CHAPTER_BY_ID[id] && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function sanitizeTasbeeh(raw: unknown, today = getLibyaDateKey()): TasbeehState {
  const defaults = getDefaultTasbeeh(today);
  if (!isPlainObject(raw)) return defaults;
  const saved = raw as Partial<TasbeehState>;
  const isSameDay = saved.dateKey === today;
  const targetVal = Number(saved.target ?? 33);
  const seenFormulaIds = new Set<string>(DEFAULT_TASBEEH_FORMULAS.map((f) => f.id));
  const cleanCustomFormulas: TasbeehFormula[] = [];

  if (Array.isArray(saved.customFormulas)) {
    for (const f of saved.customFormulas) {
      if (!isPlainObject(f)) continue;
      const id = typeof f.id === 'string' ? f.id.trim() : '';
      const text = typeof f.text === 'string' ? f.text.trim().slice(0, 140) : '';
      if (!id || !text || seenFormulaIds.has(id)) continue;
      seenFormulaIds.add(id);
      cleanCustomFormulas.push({
        id,
        text,
        virtue: typeof f.virtue === 'string' && f.virtue.trim() ? f.virtue.trim() : 'ذكر مضاف شخصياً للسبحة.',
        defaultTarget: 33,
        isCustom: true,
      });
    }
  }

  const selectedId =
    typeof saved.selectedFormulaId === 'string' && seenFormulaIds.has(saved.selectedFormulaId)
      ? saved.selectedFormulaId
      : defaults.selectedFormulaId;

  return {
    dateKey: today,
    selectedFormulaId: selectedId,
    currentCount: Math.min(MAX_SAFE_COUNTER, toSafeNonNegInt(saved.currentCount, 0)),
    target: targetVal === 33 || targetVal === 100 || targetVal === 0 ? targetVal : 33,
    todayTotal: isSameDay ? Math.min(MAX_SAFE_COUNTER, toSafeNonNegInt(saved.todayTotal, 0)) : 0,
    lifetimeTotal: Math.min(MAX_SAFE_COUNTER, toSafeNonNegInt(saved.lifetimeTotal, 0)),
    customFormulas: cleanCustomFormulas,
  };
}

/**
 * Strict in-memory validator for Backup JSON v1 before any Storage write occurs.
 * Rejects malformed, incompatible, missing-section, or out-of-range payloads.
 */
export function validateBackupJson(rawText: string): BackupValidationResult {
  const errors: string[] = [];

  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { valid: false, errors: ['ملف النسخة الاحتياطية فارغ.'] };
  }

  const byteSize = new TextEncoder().encode(rawText).length;
  if (byteSize > MAX_BACKUP_BYTES) {
    return {
      valid: false,
      errors: ['حجم ملف النسخة الاحتياطية يتجاوز الحد المسموح به (512 كيلوبايت).'],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, errors: ['تعذر قراءة الملف: صيغة JSON غير صالحة.'] };
  }

  if (!isPlainObject(parsed)) {
    return { valid: false, errors: ['بنية النسخة الاحتياطية يجب أن تكون كائن JSON.'] };
  }

  if (parsed.appId !== APP_ID) {
    errors.push('الملف لا ينتمي إلى تطبيق «أذكار الأوابين» (appId غير مطابق).');
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
    errors.push('حقل رقم المخطط (schemaVersion) مفقود أو غير صالح.');
  } else if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    errors.push(
      `إصدار النسخة الاحتياطية (${parsed.schemaVersion}) غير متوافق مع هذا الإصدار.`
    );
  }

  if (
    typeof parsed.appVersion !== 'string' ||
    parsed.appVersion.trim().length === 0 ||
    parsed.appVersion.length > 32
  ) {
    errors.push('حقل إصدار التطبيق (appVersion) مفقود أو غير صالح.');
  }

  if (typeof parsed.createdAt !== 'string' || Number.isNaN(Date.parse(parsed.createdAt))) {
    errors.push('حقل تاريخ إنشاء النسخة (createdAt) مفقود أو غير صالح.');
  }

  if (!isPlainObject(parsed.data)) {
    errors.push('قسم البيانات الرئيسي (data) مفقود أو غير صالح.');
    return { valid: false, errors };
  }

  const data = parsed.data;
  const requiredSections = ['settings', 'reminders', 'daily', 'favorites', 'tasbeeh'] as const;
  for (const section of requiredSections) {
    if (data[section] === undefined) {
      errors.push(`القسم المطلوب (${section}) مفقود داخل النسخة الاحتياطية.`);
    }
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // 1. Validate settings strictly
  const rawSettings = data.settings;
  if (!isPlainObject(rawSettings)) {
    errors.push('قسم الإعدادات (settings) غير صالح.');
  } else {
    if (rawSettings.theme !== 'light' && rawSettings.theme !== 'dark') {
      errors.push('قيمة السمة (theme) في الإعدادات غير صالحة.');
    }
    if (!ACCENT_THEMES.some((t) => t.id === rawSettings.accentColor)) {
      errors.push('لون الواجهة (accentColor) غير صالح.');
    }
    for (const boolKey of [
      'useArabicDigits',
      'hapticsEnabled',
      'feedbackMuted',
      'autoScrollNext',
    ] as const) {
      if (typeof rawSettings[boolKey] !== 'boolean') {
        errors.push(`الحقل المنطقي (settings.${boolKey}) يجب أن يكون true أو false.`);
      }
    }
    if (
      typeof rawSettings.fontScalePercent !== 'number' ||
      !Number.isFinite(rawSettings.fontScalePercent) ||
      rawSettings.fontScalePercent < 80 ||
      rawSettings.fontScalePercent > 160
    ) {
      errors.push('حجم الخط (fontScalePercent) خارج النطاق المسموح (80–160).');
    }
    if (rawSettings.sacredFont !== 'amiri' && rawSettings.sacredFont !== 'scheherazade') {
      errors.push('نوع الخط الشرعي (sacredFont) غير معروف.');
    }
    if (
      typeof rawSettings.lineHeightScale !== 'number' ||
      !Number.isFinite(rawSettings.lineHeightScale) ||
      rawSettings.lineHeightScale < 1.7 ||
      rawSettings.lineHeightScale > 2.9
    ) {
      errors.push('تباعد الأسطر (lineHeightScale) خارج النطاق المسموح (1.7–2.9).');
    }
  }

  // 2. Validate reminders strictly
  const rawReminders = data.reminders;
  if (!isPlainObject(rawReminders)) {
    errors.push('قسم التذكيرات (reminders) غير صالح.');
  } else {
    if (!isValidLibyanCityId(rawReminders.cityId)) {
      errors.push('معرّف المدينة الليبية (reminders.cityId) غير صالح أو غير موجود.');
    }
    for (const boolKey of [
      'notificationsEnabled',
      'duhaEnabled',
      'qiyamEnabled',
      'whiteDaysEnabled',
      'whiteDaysNotifyEve',
      'whiteDaysNotifyDays',
      'monThuFastingEnabled',
      'fridayDuaEnabled',
      'fridayKahfEnabled',
      'soundEnabled',
    ] as const) {
      if (typeof rawReminders[boolKey] !== 'boolean') {
        errors.push(`الحقل المنطقي (reminders.${boolKey}) غير صالح.`);
      }
    }

    if (!isPlainObject(rawReminders.prayerAlerts)) {
      errors.push('خريطة تنبيهات الصلوات (prayerAlerts) غير صالحة.');
    } else {
      for (const pId of PRAYER_IDS) {
        if (typeof rawReminders.prayerAlerts[pId] !== 'boolean') {
          errors.push(`حالة تنبيه الصلاة (${pId}) مفقودة أو غير صالحة.`);
        }
      }
    }

    if (
      rawReminders.duhaMode !== 'start' &&
      rawReminders.duhaMode !== 'best' &&
      rawReminders.duhaMode !== 'before_end_30' &&
      rawReminders.duhaMode !== 'custom'
    ) {
      errors.push('نمط منبّه الضحى (duhaMode) غير صالح.');
    }

    if (
      rawReminders.qiyamMode !== 'last_third' &&
      rawReminders.qiyamMode !== 'before_fajr_60' &&
      rawReminders.qiyamMode !== 'before_fajr_30' &&
      rawReminders.qiyamMode !== 'custom'
    ) {
      errors.push('نمط منبّه قيام الليل (qiyamMode) غير صالح.');
    }

    for (const timeKey of [
      'duhaCustomTime',
      'qiyamCustomTime',
      'whiteDaysEveTime',
      'whiteDaysMorningTime',
      'fridayKahfTime',
    ] as const) {
      if (!isValidHHMM(rawReminders[timeKey])) {
        errors.push(`صيغة الوقت (${timeKey}) غير صالحة؛ المتوقع HH:MM بنظام 24 ساعة.`);
      }
    }

    if (
      typeof rawReminders.fridayDuaMinutesBeforeMaghrib !== 'number' ||
      !VALID_FRIDAY_LEADS.includes(
        rawReminders.fridayDuaMinutesBeforeMaghrib as (typeof VALID_FRIDAY_LEADS)[number]
      )
    ) {
      errors.push('قيمة تذكير ساعة الاستجابة قبل المغرب يجب أن تكون 15 أو 30 أو 45 أو 60.');
    }

    if (!Array.isArray(rawReminders.customAdhkarReminders)) {
      errors.push('قائمة تنبيهات الأذكار المخصصة يجب أن تكون مصفوفة.');
    } else if (rawReminders.customAdhkarReminders.length > 100) {
      errors.push('عدد تنبيهات الأذكار المخصصة يتجاوز الحد المسموح (100).');
    } else {
      const customIds = new Set<string>();
      rawReminders.customAdhkarReminders.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          errors.push(`التنبيه المخصص رقم ${idx + 1} ليس كائناً صالحاً.`);
          return;
        }
        if (typeof item.id !== 'string' || item.id.trim().length === 0) {
          errors.push(`معرّف التنبيه المخصص رقم ${idx + 1} غير صالح.`);
        } else if (customIds.has(item.id)) {
          errors.push(`تكرار معرّف التنبيه المخصص (${item.id}).`);
        } else {
          customIds.add(item.id);
        }
        if (typeof item.chapterId !== 'string' || !HISN_CHAPTER_BY_ID[item.chapterId]) {
          errors.push(`معرّف الباب في التنبيه المخصص رقم ${idx + 1} غير موجود.`);
        }
        if (!isValidHHMM(item.timeHHMM)) {
          errors.push(`صيغة وقت التنبيه المخصص رقم ${idx + 1} غير صالحة.`);
        }
        if (typeof item.enabled !== 'boolean') {
          errors.push(`حالة تفعيل التنبيه المخصص رقم ${idx + 1} يجب أن تكون منطقية.`);
        }
        if (
          item.note !== undefined &&
          (typeof item.note !== 'string' || item.note.length > 160)
        ) {
          errors.push(`ملاحظة التنبيه المخصص رقم ${idx + 1} غير صالحة.`);
        }
      });
    }
  }

  // 3. Validate daily progress strictly
  const rawDaily = data.daily;
  if (!isPlainObject(rawDaily)) {
    errors.push('قسم تقدّم الأذكار اليومي (daily) غير صالح.');
  } else {
    if (!isValidDateKey(rawDaily.dateKey)) {
      errors.push('تاريخ السجل اليومي (daily.dateKey) غير صالح.');
    }
    if (!isPlainObject(rawDaily.counts)) {
      errors.push('خريطة العدّادات اليومية (daily.counts) غير صالحة.');
    } else {
      const entries = Object.entries(rawDaily.counts);
      if (entries.length > 500) {
        errors.push('عدد عناصر السجل اليومي يتجاوز الحد المنطقي.');
      } else {
        for (const [itemId, count] of entries) {
          const item = HISN_ITEM_BY_ID[itemId];
          if (!item) {
            errors.push(`معرّف الذكر (${itemId}) في السجل اليومي غير موجود.`);
            break;
          }
          if (
            typeof count !== 'number' ||
            !Number.isInteger(count) ||
            count < 0 ||
            count > item.count
          ) {
            errors.push(`قيمة عدّاد الذكر (${itemId}) خارج النطاق المسموح (0–${item.count}).`);
            break;
          }
        }
      }
    }
  }

  // 4. Validate favorites strictly
  const rawFavorites = data.favorites;
  if (!Array.isArray(rawFavorites)) {
    errors.push('قسم المفضلة (favorites) يجب أن يكون مصفوفة.');
  } else if (rawFavorites.length > 200) {
    errors.push('عدد عناصر المفضلة يتجاوز الحد المسموح (200).');
  } else {
    const favSeen = new Set<string>();
    for (const chId of rawFavorites) {
      if (typeof chId !== 'string' || !HISN_CHAPTER_BY_ID[chId]) {
        errors.push(`معرّف الباب في المفضلة (${String(chId)}) غير صالح أو غير موجود.`);
        break;
      }
      if (favSeen.has(chId)) {
        errors.push(`يوجد معرّف مكرر في المفضلة (${chId}).`);
        break;
      }
      favSeen.add(chId);
    }
  }

  // 5. Validate tasbeeh strictly
  const rawTasbeeh = data.tasbeeh;
  if (!isPlainObject(rawTasbeeh)) {
    errors.push('قسم السبحة (tasbeeh) غير صالح.');
  } else {
    if (!isValidDateKey(rawTasbeeh.dateKey)) {
      errors.push('تاريخ السبحة (tasbeeh.dateKey) غير صالح.');
    }
    for (const intKey of ['currentCount', 'todayTotal', 'lifetimeTotal'] as const) {
      const v = rawTasbeeh[intKey];
      if (
        typeof v !== 'number' ||
        !Number.isInteger(v) ||
        v < 0 ||
        v > MAX_SAFE_COUNTER
      ) {
        errors.push(`قيمة عدّاد السبحة (tasbeeh.${intKey}) خارج النطاق المسموح.`);
      }
    }
    if (
      typeof rawTasbeeh.target !== 'number' ||
      !VALID_TASBEEH_TARGETS.includes(
        rawTasbeeh.target as (typeof VALID_TASBEEH_TARGETS)[number]
      )
    ) {
      errors.push('هدف السبحة (tasbeeh.target) يجب أن يكون 33 أو 100 أو 0.');
    }

    const formulaIds = new Set<string>(DEFAULT_TASBEEH_FORMULAS.map((f) => f.id));
    if (!Array.isArray(rawTasbeeh.customFormulas)) {
      errors.push('قائمة صيغ السبحة المخصصة يجب أن تكون مصفوفة.');
    } else if (rawTasbeeh.customFormulas.length > 100) {
      errors.push('عدد صيغ السبحة المخصصة يتجاوز الحد المسموح (100).');
    } else {
      rawTasbeeh.customFormulas.forEach((f, idx) => {
        if (!isPlainObject(f)) {
          errors.push(`صيغة التسبيح المخصصة رقم ${idx + 1} غير صالحة.`);
          return;
        }
        if (typeof f.id !== 'string' || f.id.trim().length === 0) {
          errors.push(`معرّف صيغة التسبيح رقم ${idx + 1} غير صالح.`);
        } else if (formulaIds.has(f.id)) {
          errors.push(`تكرار معرّف صيغة التسبيح (${f.id}).`);
        } else {
          formulaIds.add(f.id);
        }
        if (typeof f.text !== 'string' || f.text.trim().length === 0 || f.text.length > 140) {
          errors.push(`نص صيغة التسبيح رقم ${idx + 1} فارغ أو يتجاوز 140 حرفاً.`);
        }
        if (f.virtue !== undefined && typeof f.virtue !== 'string') {
          errors.push(`فضل صيغة التسبيح رقم ${idx + 1} يجب أن يكون نصاً.`);
        }
      });
    }

    if (
      typeof rawTasbeeh.selectedFormulaId !== 'string' ||
      !formulaIds.has(rawTasbeeh.selectedFormulaId)
    ) {
      errors.push('صيغة التسبيح المختارة (selectedFormulaId) غير موجودة.');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const verifiedDailyDate = (rawDaily as DailyProgressState).dateKey;
  const verifiedTasbeehDate = (rawTasbeeh as TasbeehState).dateKey;

  const sanitizedState: PersistedAppState = {
    settings: {
      ...sanitizeSettings(rawSettings),
      digitsDefaultVersion: 2,
      useArabicDigits: (rawSettings as UserSettings).useArabicDigits,
    },
    reminders: sanitizeReminders(rawReminders),
    daily: sanitizeDailyProgress(rawDaily, verifiedDailyDate),
    favorites: sanitizeFavorites(rawFavorites),
    tasbeeh: sanitizeTasbeeh(rawTasbeeh, verifiedTasbeehDate),
  };

  const payload: BackupPayloadV1 = {
    appId: APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion: String(parsed.appVersion ?? APP_VERSION),
    createdAt: new Date(String(parsed.createdAt)).toISOString(),
    data: sanitizedState,
  };

  return { valid: true, payload, sanitizedState };
}
