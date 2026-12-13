import { Capacitor } from '@capacitor/core';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignJustify,
  ArrowLeft,
  Bell,
  BellRing,
  BookOpen,
  Check,
  ChevronLeft,
  Clock,
  Download,
  Hash,
  MapPin,
  Moon,
  Palette,
  Plus,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Type,
  Upload,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import {
  ALL_HISN_CHAPTERS,
  HISN_CATEGORY_BY_ID,
  HISN_CHAPTER_BY_ID,
  HISN_CHAPTER_SEARCH_INDEX,
} from '../data/azkarData';
import type {
  AtomicRestoreResult,
  BackupValidationResult,
  CustomAdhkarReminder,
  ReminderSettings,
  UserSettings,
} from '../hooks/useAdhkarStore';
import {
  ExactAlarmStatus,
  NotificationPermStatus,
} from '../utils/nativeNotifications';
import {
  formatMinutesTo12h,
  LIBYA_AWQAF_CONFIG,
  parseHHMMToMinutes,
} from '../utils/libyaTime';
import {
  ACCENT_THEMES,
  formatArabicCount,
  formatDigits,
  matchesArabicTokens,
  SACRED_FONT_OPTIONS,
  tokenizeArabicQuery,
} from '../utils/themeAndDigits';
import { LibyanCityPicker } from './LibyanCityPicker';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';
import { ThemePickerSheet } from './ThemePickerSheet';

export interface SettingsViewProps {
  readonly settings: UserSettings;
  readonly reminders: ReminderSettings;
  readonly notificationPermission: NotificationPermStatus;
  readonly exactAlarmStatus: ExactAlarmStatus;
  readonly ignoringBatteryOptimizations: boolean | null;
  readonly workScheduled: boolean;
  readonly scheduledNotificationsCount: number;
  readonly onUpdateSettings: (patch: Partial<UserSettings>) => void;
  readonly onUpdateReminders: (patch: Partial<ReminderSettings>) => void;
  readonly onToggleNotifications: (enabled: boolean) => Promise<{
    enabled: boolean;
    permission: NotificationPermStatus;
    scheduledCount: number;
  }>;
  readonly onSendTestNotification: () => Promise<boolean>;
  readonly onRequestExactAlarms: () => Promise<ExactAlarmStatus>;
  readonly onOpenNotificationSettings: () => Promise<boolean>;
  readonly onOpenBatteryOptimizationSettings: () => Promise<boolean>;
  readonly onAddCustomReminder: (chapterId: string, timeHHMM: string, note?: string) => void;
  readonly onUpdateCustomReminder: (
    id: string,
    patch: Partial<Pick<CustomAdhkarReminder, 'chapterId' | 'timeHHMM' | 'enabled' | 'note'>>
  ) => void;
  readonly onRemoveCustomReminder: (id: string) => void;
  readonly onTestCustomReminder: (id: string) => void;
  readonly onExportBackup: () => Promise<
    { ok: true; fileName: string } | { ok: false; cancelled?: boolean; error: string }
  >;
  readonly onPreviewBackup: (rawText: string) => BackupValidationResult;
  readonly onRestoreBackup: (rawText: string) => Promise<AtomicRestoreResult>;
  readonly onOpenChapter: (chapterId: string) => void;
  readonly onNotify: (message: string) => void;
}

const QUICK_CHAPTER_IDS = [
  'dn-2-morning',
  'dn-3-evening',
  'ts-6-istighfar-tawbah',
  'dn-4-sleep',
  'wp-16-after-salam',
] as const;

const QUICK_TIME_PRESETS = [
  { label: 'الفجر', hhmm: '05:30' },
  { label: 'الصباح', hhmm: '07:00' },
  { label: 'المساء', hhmm: '17:30' },
  { label: 'النوم', hhmm: '22:30' },
];

export const SettingsView = memo(function SettingsView({
  settings,
  reminders,
  notificationPermission,
  exactAlarmStatus,
  ignoringBatteryOptimizations,
  workScheduled,
  scheduledNotificationsCount,
  onUpdateSettings,
  onUpdateReminders,
  onToggleNotifications,
  onSendTestNotification,
  onRequestExactAlarms,
  onOpenNotificationSettings,
  onOpenBatteryOptimizationSettings,
  onAddCustomReminder,
  onUpdateCustomReminder,
  onRemoveCustomReminder,
  onTestCustomReminder,
  onExportBackup,
  onPreviewBackup,
  onRestoreBackup,
  onOpenChapter,
  onNotify,
}: Readonly<SettingsViewProps>) {
  const [colorSheetOpen, setColorSheetOpen] = useState(false);
  const [addReminderOpen, setAddReminderOpen] = useState(false);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [newChapterId, setNewChapterId] = useState<string>('ts-6-istighfar-tawbah');
  const [newTimeHHMM, setNewTimeHHMM] = useState<string>('21:00');
  const [newNote, setNewNote] = useState<string>('');
  const [chapterSearch, setChapterSearch] = useState<string>('');
  const [notifBusy, setNotifBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    rawText: string;
    fileName: string;
    validation: BackupValidationResult;
  } | null>(null);

  useEffect(() => {
    if (!addReminderOpen && !pendingRestore && !methodologyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingRestore && !backupBusy) {
          setPendingRestore(null);
        } else if (methodologyOpen) {
          setMethodologyOpen(false);
        } else if (addReminderOpen) {
          setAddReminderOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addReminderOpen, backupBusy, methodologyOpen, pendingRestore]);

  const d = (val: string | number) => formatDigits(val, settings.useArabicDigits);
  const activeAccent =
    ACCENT_THEMES.find((t) => t.id === settings.accentColor) ?? ACCENT_THEMES[0];

  const previewFontPx = Math.round(23 * (settings.fontScalePercent / 100));

  const enabledCustomCount = useMemo(
    () => reminders.customAdhkarReminders.filter((r) => r.enabled).length,
    [reminders.customAdhkarReminders]
  );

  const filteredChapters = useMemo(() => {
    const tokens = tokenizeArabicQuery(chapterSearch);
    if (tokens.length === 0) return ALL_HISN_CHAPTERS;
    return ALL_HISN_CHAPTERS.filter((ch) => {
      const indexed = HISN_CHAPTER_SEARCH_INDEX[ch.id];
      return indexed ? matchesArabicTokens(indexed.normalizedTitleAndCategory, tokens) : false;
    });
  }, [chapterSearch]);

  const isNotificationsActive =
    reminders.notificationsEnabled && notificationPermission === 'granted';

  const notifSubtitle = (() => {
    if (isNotificationsActive) {
      return scheduledNotificationsCount > 0
        ? `مفعّلة — ${formatArabicCount(
            scheduledNotificationsCount,
            'إشعار مجدول',
            'إشعاران مجدولان',
            'إشعارات مجدولة',
            'إشعاراً مجدولاً',
            settings.useArabicDigits
          )} للأيام القادمة`
        : 'مفعّلة — فعّل أي تنبيه للصلاة أو الأذكار للجدولة';
    }
    if (notificationPermission === 'denied') {
      return 'الإذن مرفوض — اسمح بالإشعارات للتطبيق من إعدادات أندرويد';
    }
    return 'لتلقي تنبيهات الصلاة والأذكار وقيام الليل والأيام البيض حتى عند إغلاق التطبيق';
  })();

  const handleToggleSystemNotifications = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const nextTarget = !isNotificationsActive;
      const res = await onToggleNotifications(nextTarget);
      if (!nextTarget) {
        onNotify('تم إيقاف الإشعارات');
      } else if (res.enabled) {
        onNotify(
          res.scheduledCount > 0
            ? `تم تشغيل الإشعارات (${formatArabicCount(
                res.scheduledCount,
                'إشعار مجدول',
                'إشعاران مجدولان',
                'إشعارات مجدولة',
                'إشعاراً مجدولاً',
                settings.useArabicDigits
              )})`
            : 'تم تشغيل الإشعارات'
        );
      } else if (res.permission === 'denied') {
        onNotify('تم رفض إذن الإشعارات — يمكنك تفعيله من إعدادات أندرويد');
      } else {
        onNotify('تشغيل الإشعارات الأصيلة متاح داخل تطبيق أندرويد');
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const handleSendTestNotification = async () => {
    const sent = await onSendTestNotification();
    if (sent) {
      onNotify('سيصل إشعار تجريبي خلال لحظات');
    } else {
      onNotify('تعذر إرسال الإشعار التجريبي — تأكد من منح إذن الإشعارات على أندرويد');
    }
  };

  const handleRequestExactAlarms = async () => {
    const status = await onRequestExactAlarms();
    if (status === 'granted') {
      onNotify('تم تفعيل التنبيهات الدقيقة لمواقيت الصلاة');
    } else {
      onNotify('اختر «السماح بضبط التنبيهات والتذكيرات» لتوقيت دقيق تماماً');
    }
  };

  const handleSaveCustomReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const chapter = HISN_CHAPTER_BY_ID[newChapterId];
    if (!chapter || !/^\d{2}:\d{2}$/.test(newTimeHHMM)) return;
    onAddCustomReminder(newChapterId, newTimeHHMM, newNote);
    const time12h = formatMinutesTo12h(parseHHMMToMinutes(newTimeHHMM));
    onNotify(`تمت جدولة تنبيه «${chapter.title}» يومياً الساعة ${d(time12h)}`);
    setAddReminderOpen(false);
    setNewNote('');
    setChapterSearch('');
  };

  const handleExportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const res = await onExportBackup();
      if (res.ok) {
        onNotify(`تم تجهيز النسخة الاحتياطية (${res.fileName})`);
      } else if (!res.cancelled) {
        onNotify(res.error);
      }
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawText = await file.text();
      const validation = onPreviewBackup(rawText);
      setPendingRestore({
        rawText,
        fileName: file.name,
        validation,
      });
    } catch {
      setPendingRestore({
        rawText: '',
        fileName: file.name,
        validation: {
          valid: false,
          errors: ['تعذر قراءة الملف المختار. تأكد أنه ملف نصي بصيغة JSON.'],
        },
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || !pendingRestore.validation.valid || backupBusy) return;
    setBackupBusy(true);
    try {
      const res = await onRestoreBackup(pendingRestore.rawText);
      if (res.ok) {
        setPendingRestore(null);
        onNotify('تمت استعادة النسخة الاحتياطية بنجاح');
      } else {
        setPendingRestore((prev) =>
          prev
            ? {
                ...prev,
                validation: { valid: false, errors: res.errors },
              }
            : null
        );
      }
    } finally {
      setBackupBusy(false);
    }
  };

  const selectedNewChapter = HISN_CHAPTER_BY_ID[newChapterId];

  return (
    <div className="space-y-6">
      {/* Curved Theme Header */}
      <header className="relative overflow-hidden rounded-b-3xl theme-header-gradient text-white px-5 pt-safe-header pb-7 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full text-white" />
        <div className="relative z-10 max-w-3xl mx-auto">
          <div className="flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-white/90 shrink-0" />
            <h1 className="text-2xl font-bold">الإعدادات</h1>
          </div>
          <p className="text-xs sm:text-sm text-white/85 mt-1.5 leading-relaxed">
            تخصيص ألوان الواجهة، الخط، الأرقام، وجدولة تنبيهات الأذكار اليومية
          </p>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-5">
        {/* 1. Appearance & Display Card */}
        <section className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center gap-2.5">
            <Palette className="w-5 h-5 theme-text shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              المظهر والعرض
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* Theme Color Picker Trigger (Opens ThemePickerSheet) */}
            <button
              type="button"
              onClick={() => setColorSheetOpen(true)}
              className="w-full min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-right"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    لون الواجهة
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    اللون الحالي: {activeAccent.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className="w-6 h-6 rounded-full border-2 border-white dark:border-slate-800 shadow-xs"
                  style={{ backgroundColor: activeAccent.primary }}
                />
                <ChevronLeft className="w-4 h-4 text-slate-400" />
              </div>
            </button>

            {/* Light / Dark Mode Switch */}
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  {settings.theme === 'dark' ? (
                    <Moon className="w-5 h-5" />
                  ) : (
                    <Sun className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    الوضع الليلي
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {settings.theme === 'dark' ? 'مفعّل — مريح للعين ليلاً' : 'معطّل — الوضع الفاتح'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.theme === 'dark'}
                aria-label="تبديل الوضع الليلي"
                onClick={() =>
                  onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  settings.theme === 'dark' ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    settings.theme === 'dark' ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Arabic Numerals Toggle (0-9 vs ٠-٩) */}
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Hash className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    أرقام عربية
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {settings.useArabicDigits
                      ? 'الأرقام الهندية العربية ٠١٢٣٤٥٦٧٨٩'
                      : 'الأرقام الإنجليزية 0123456789'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.useArabicDigits}
                aria-label="التبديل إلى الأرقام العربية الهندية"
                onClick={() =>
                  onUpdateSettings({ useArabicDigits: !settings.useArabicDigits })
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  settings.useArabicDigits ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    settings.useArabicDigits ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* 2. System Notifications & Alarms Card */}
        <section
          aria-labelledby="notifications-settings-title"
          className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden"
        >
          <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center gap-2.5">
            <Bell className="w-5 h-5 theme-text shrink-0" />
            <h2
              id="notifications-settings-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              الإشعارات والتنبيهات
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* Master Notifications Switch */}
            <div className="min-h-[68px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    تشغيل الإشعارات
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed tabular-nums">
                    {notifSubtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isNotificationsActive}
                aria-label="تشغيل الإشعارات"
                disabled={notifBusy}
                onClick={handleToggleSystemNotifications}
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 disabled:opacity-50 ${
                  isNotificationsActive ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    isNotificationsActive ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Permanent Denial Shortcut to Android Notification Settings */}
            {Capacitor.isNativePlatform() && notificationPermission === 'denied' && (
              <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      السماح بالإشعارات من النظام
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      تم رفض إذن الإشعارات مسبقاً؛ افتح إعدادات التطبيق لتفعيلها يدوياً
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenNotificationSettings()}
                  className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  فتح الإعدادات
                </button>
              </div>
            )}

            {/* Instant Test Notification */}
            {isNotificationsActive && (
              <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                    <Check className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      تجربة إشعار الآن
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      إرسال إشعار تجريبي للتحقق من عمل التنبيهات على جهازك
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendTestNotification}
                  className="min-h-[38px] px-3.5 rounded-xl theme-bg text-white text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                >
                  تجربة
                </button>
              </div>
            )}

            {/* Native Exact Alarm & WorkManager Auto-Renewal Health Indicators */}
            {Capacitor.isNativePlatform() && isNotificationsActive && (
              <div className="px-4 sm:px-5 py-3.5 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 theme-text shrink-0" />
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    حالة الاعتمادية في الخلفية
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      exactAlarmStatus === 'granted'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-900/50'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      التنبيه الدقيق: {exactAlarmStatus === 'granted' ? 'مفعّل' : 'تقريبي'}
                    </span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      workScheduled
                        ? 'theme-bg-soft theme-text border theme-border/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span>
                      التجديد التلقائي ({d(7)} أيام): {workScheduled ? 'نشط' : 'قيد التهيئة'}
                    </span>
                  </span>
                </div>
              </div>
            )}

            {/* Android Exact Alarm Setting Helper */}
            {Capacitor.isNativePlatform() &&
              isNotificationsActive &&
              exactAlarmStatus !== 'granted' &&
              exactAlarmStatus !== 'unsupported' && (
                <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                        دقة مواقيت التنبيه
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        فعّل «التنبيهات والتذكيرات الدقيقة» لوصول إشعارات الصلاة والأذكار في الثانية المحددة
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRequestExactAlarms}
                    className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                  >
                    ضبط الدقة
                  </button>
                </div>
              )}

            {/* Android Battery Optimization Exemption Row */}
            {Capacitor.isNativePlatform() && isNotificationsActive && (
              <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      ignoringBatteryOptimizations
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'theme-bg-soft theme-text'
                    }`}
                  >
                    <Settings className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      استثناء تحسين البطارية
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {ignoringBatteryOptimizations
                        ? 'مفعّل — التطبيق مستثنى من قيود البطارية لضمان انتظام التنبيهات'
                        : 'لتفادي تأخير تنبيهات الفجر وقيام الليل، استثنِ التطبيق (غير مقيد) من إعدادات البطارية'}
                    </p>
                  </div>
                </div>

                {ignoringBatteryOptimizations ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold whitespace-nowrap shrink-0">
                    مفعّل
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenBatteryOptimizationSettings()}
                    className="min-h-[38px] px-3.5 rounded-xl theme-bg text-white text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                  >
                    ضبط البطارية
                  </button>
                )}
              </div>
            )}

            {/* Alarm Sound Toggle */}
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Volume2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    نغمة التنبيهات
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    صوت الإشعار ونغمة تنبيهات الصلاة وقيام الليل والأذكار
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.soundEnabled}
                aria-label="نغمة التنبيهات"
                onClick={() =>
                  onUpdateReminders({ soundEnabled: !reminders.soundEnabled })
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  reminders.soundEnabled ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    reminders.soundEnabled ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* 3. Custom Daily Adhkar Reminders Scheduler Card */}
        <section
          aria-labelledby="custom-adhkar-reminders-title"
          className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BellRing className="w-5 h-5 theme-text shrink-0" />
              <div className="min-w-0">
                <h2
                  id="custom-adhkar-reminders-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  جدولة تنبيهات الأذكار اليومية
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {d(enabledCustomCount)} مفعّل من {d(reminders.customAdhkarReminders.length)} ·
                  بتوقيت ليبيا
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAddReminderOpen(true)}
              className="min-h-[38px] px-3.5 rounded-xl theme-bg text-white text-xs font-bold inline-flex items-center gap-1 hover:opacity-95 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>إضافة تنبيه</span>
            </button>
          </div>

          {reminders.customAdhkarReminders.length === 0 ? (
            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-800 p-6 text-center space-y-3">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                لا توجد تنبيهات يومية مخصصة بعد
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                حدّد أي ذكر من أذكار الأوابين واضبط الوقت المناسب لك بدقة لتتلقى تذكيراً يومياً هادئاً.
              </p>
              <button
                type="button"
                onClick={() => setAddReminderOpen(true)}
                className="min-h-[40px] px-4 rounded-xl theme-bg text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>جدولة أول تنبيه</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {reminders.customAdhkarReminders.map((item) => {
                const chapter = HISN_CHAPTER_BY_ID[item.chapterId];
                if (!chapter) return null;
                const categoryTitle = HISN_CATEGORY_BY_ID[chapter.categoryId]?.title ?? '';
                const formatted12h = formatMinutesTo12h(parseHHMMToMinutes(item.timeHHMM));

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-3 transition-opacity ${
                      item.enabled ? 'opacity-100' : 'opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenChapter(chapter.id)}
                        className="text-right min-w-0 flex-1 group"
                      >
                        <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:underline leading-snug">
                          {chapter.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {categoryTitle}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.enabled}
                        aria-label={`تفعيل تنبيه ${chapter.title}`}
                        onClick={() => {
                          const nextEnabled = !item.enabled;
                          onUpdateCustomReminder(item.id, { enabled: nextEnabled });
                          onNotify(
                            nextEnabled
                              ? `تم تفعيل تنبيه «${chapter.title}» الساعة ${d(formatted12h)}`
                              : `تم إيقاف تنبيه «${chapter.title}»`
                          );
                        }}
                        className={`relative w-12 h-7 rounded-full transition-colors shrink-0 mt-0.5 ${
                          item.enabled ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                            item.enabled ? '-translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <label className="inline-flex items-center gap-2 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 px-3 min-h-[38px] focus-within:border-slate-400">
                          <Clock className="w-4 h-4 theme-text shrink-0" />
                          <span className="sr-only">وقت تنبيه {chapter.title}</span>
                          <input
                            type="time"
                            dir="ltr"
                            value={item.timeHHMM}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (!/^\d{2}:\d{2}$/.test(val)) return;
                              onUpdateCustomReminder(item.id, { timeHHMM: val });
                              const next12h = formatMinutesTo12h(parseHHMMToMinutes(val));
                              onNotify(
                                `تم ضبط وقت «${chapter.title}» على ${d(next12h)} بتوقيت ليبيا`
                              );
                            }}
                            className="bg-transparent text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none"
                          />
                        </label>
                        <span className="text-xs font-bold theme-text tabular-nums">
                          {d(formatted12h)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onTestCustomReminder(item.id)}
                          aria-label={`تجربة تنبيه ${chapter.title}`}
                          title="تجربة التنبيه"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveCustomReminder(item.id);
                            onNotify(`تم حذف تنبيه «${chapter.title}»`);
                          }}
                          aria-label={`حذف تنبيه ${chapter.title}`}
                          title="حذف التنبيه"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-rose-500/80 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Reading Typography Card */}
        <section className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5">
            <Type className="w-5 h-5 theme-text shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              خط النصوص الشرعية
            </h2>
          </div>

          {/* 2-Column Sacred Font Selector */}
          <div className="grid grid-cols-2 gap-3">
            {SACRED_FONT_OPTIONS.map((font) => {
              const selected = settings.sacredFont === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ sacredFont: font.id });
                    onNotify(`تم تغيير خط القراءة إلى ${font.nameAr}`);
                  }}
                  className={`relative rounded-xl p-3.5 text-center transition-all flex flex-col items-center justify-center gap-1 ${
                    selected
                      ? 'theme-bg-soft border-2 theme-border'
                      : 'bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {selected && (
                    <span className="absolute top-2 left-2 w-4 h-4 rounded-full theme-bg text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[2.8]" />
                    </span>
                  )}
                  <span
                    className={`text-lg font-bold leading-relaxed ${
                      selected ? 'theme-text' : 'text-slate-800 dark:text-slate-100'
                    }`}
                    style={{ fontFamily: font.cssFamily }}
                  >
                    أبجد هوز
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {font.nameAr}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    ({font.nameEn})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Font Size Control (80% - 160%) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                حجم خط القراءة
              </span>
              <span className="px-2.5 py-0.5 rounded-full theme-bg-soft theme-text text-xs font-bold tabular-nums">
                {d(settings.fontScalePercent)}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    fontScalePercent: Math.max(80, settings.fontScalePercent - 10),
                  })
                }
                disabled={settings.fontScalePercent <= 80}
                aria-label="تصغير الخط"
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-app-inset dark:bg-app-inset-dark text-xs font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40 active:scale-95 transition-all"
              >
                أ-
              </button>

              <input
                type="range"
                aria-label="حجم خط القراءة بالنسبة المئوية"
                min={80}
                max={160}
                step={5}
                value={settings.fontScalePercent}
                onChange={(e) =>
                  onUpdateSettings({ fontScalePercent: Number(e.target.value) })
                }
                className="flex-1 theme-range"
              />

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    fontScalePercent: Math.min(160, settings.fontScalePercent + 10),
                  })
                }
                disabled={settings.fontScalePercent >= 160}
                aria-label="تكبير الخط"
                className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-app-inset dark:bg-app-inset-dark text-sm font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40 active:scale-95 transition-all"
              >
                أ+
              </button>
            </div>
          </div>

          {/* Line Height Control */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlignJustify className="w-4 h-4 theme-text shrink-0" />
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  تباعد الأسطر
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full theme-bg-soft theme-text text-xs font-bold tabular-nums">
                {d(settings.lineHeightScale.toFixed(2))}
              </span>
            </div>

            <input
              type="range"
              aria-label="تباعد الأسطر للنصوص الشرعية"
              min={1.75}
              max={2.85}
              step={0.1}
              value={settings.lineHeightScale}
              onChange={(e) =>
                onUpdateSettings({ lineHeightScale: Number(e.target.value) })
              }
              className="w-full theme-range"
            />

            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {[
                { label: 'متقارب', value: 1.85 },
                { label: 'متوازن', value: 2.25 },
                { label: 'مريح وواسع', value: 2.65 },
              ].map((preset) => {
                const isClose = Math.abs(settings.lineHeightScale - preset.value) < 0.08;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onUpdateSettings({ lineHeightScale: preset.value })}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs transition-all ${
                      isClose
                        ? 'theme-bg-soft border-2 theme-border theme-text font-bold'
                        : 'bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Multi-line Sacred Text Preview */}
          <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/80 dark:border-slate-800 p-4 text-right space-y-2">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              معاينة مباشرة للنص الشرعي
            </p>
            <p
              className="sacred-reading-text text-slate-900 dark:text-slate-100"
              style={{ fontSize: `${previewFontPx}px` }}
            >
              اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ.
            </p>
          </div>
        </section>

        {/* 4. Libya Location, Haptics, Auto-Advance & Notifications */}
        <section className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 theme-text shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              المدينة والتفضيلات
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* City selector */}
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    المدينة (توقيت ليبيا)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    لمواقيت الصلاة وصلاة الضحى وقيام الليل
                  </p>
                </div>
              </div>

              <LibyanCityPicker
                cityId={reminders.cityId}
                useArabicDigits={settings.useArabicDigits}
                variant="settings"
                onSelectCity={(city) => {
                  onUpdateReminders({ cityId: city.id });
                  onNotify(`تم ضبط المدينة على ${city.name}`);
                }}
              />
            </div>

            {/* Haptics toggle */}
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Vibrate className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    الاهتزاز عند النقر
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    اهتزاز خفيف في الأذكار والسبحة
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.hapticsEnabled}
                aria-label="الاهتزاز عند النقر"
                onClick={() =>
                  onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  settings.hapticsEnabled ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    settings.hapticsEnabled ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Auto-Advance to Next Dhikr toggle */}
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <ArrowLeft className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    الانتقال التلقائي للذكر التالي
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    الانتقال تلقائياً فور إتمام تكرار الذكر
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.autoScrollNext}
                aria-label="الانتقال التلقائي للذكر التالي"
                onClick={() =>
                  onUpdateSettings({ autoScrollNext: !settings.autoScrollNext })
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  settings.autoScrollNext ? 'theme-bg' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 right-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    settings.autoScrollNext ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* 5. Backup & Atomic Restore (JSON via Capacitor Filesystem + Share) */}
        <section
          aria-labelledby="backup-restore-title"
          className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden"
        >
          <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 theme-text shrink-0" />
            <div>
              <h2
                id="backup-restore-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                النسخ الاحتياطي والاستعادة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                حفظ أو استعادة الإعدادات والمفضلة والتسبيح وتقدمك في ملف JSON محلي آمن
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    تصدير نسخة احتياطية
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    حفظ أو مشاركة نسخة كاملة بصيغة JSON على جهازك
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={backupBusy}
                onClick={handleExportBackup}
                className="min-h-[38px] px-3.5 rounded-xl theme-bg text-white text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-transform disabled:opacity-50"
              >
                {backupBusy ? 'جاري التجهيز...' : 'تصدير'}
              </button>
            </div>

            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    استعادة من ملف JSON
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    فحص شامل للبنية والسلامة قبل الاستبدال الكامل للبيانات
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportFileChange}
              />
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-app-inset dark:bg-app-inset-dark text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 active:scale-95 transition-transform disabled:opacity-50"
              >
                اختيار ملف
              </button>
            </div>
          </div>
        </section>

        {/* 6. Sharia & Astronomical Documentation Methodology Card */}
        <section
          aria-labelledby="methodology-section-title"
          className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setMethodologyOpen(true)}
            className="w-full min-h-[68px] px-4 sm:px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-right"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                <Scale className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="methodology-section-title"
                  className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  منهجية التوثيق والمراجعة الشرعية
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  مصادر الأذكار والأحاديث، ومعايير الأوقاف الليبية لمواقيت الصلاة والقبلة
                </p>
              </div>
            </div>

            <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </section>
      </div>

      {/* Add Custom Daily Adhkar Reminder Bottom Sheet / Modal */}
      {addReminderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-reminder-sheet-title"
          onClick={() => setAddReminderOpen(false)}
        >
          <form
            onSubmit={handleSaveCustomReminder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-3 shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2
                    id="add-reminder-sheet-title"
                    className="text-lg font-bold text-slate-900 dark:text-slate-100"
                  >
                    جدولة تنبيه يومي جديد
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    اختر الذكر المراد قراءته وحدّد الوقت بدقة بتوقيت ليبيا
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddReminderOpen(false)}
                  aria-label="إغلاق"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {/* 1. Exact Time Selection */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="new-reminder-time"
                    className="text-sm font-bold text-slate-900 dark:text-slate-100"
                  >
                    وقت التنبيه اليومي
                  </label>
                  <span className="text-xs font-bold theme-text tabular-nums">
                    {d(formatMinutesTo12h(parseHHMMToMinutes(newTimeHHMM)))} · ليبيا
                  </span>
                </div>

                <div className="flex items-center gap-3 rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 px-4 py-2.5">
                  <Clock className="w-5 h-5 theme-text shrink-0" />
                  <input
                    id="new-reminder-time"
                    type="time"
                    dir="ltr"
                    required
                    value={newTimeHHMM}
                    onChange={(e) => {
                      if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                        setNewTimeHHMM(e.target.value);
                      }
                    }}
                    className="flex-1 bg-transparent text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {QUICK_TIME_PRESETS.map((preset) => {
                    const active = newTimeHHMM === preset.hhmm;
                    return (
                      <button
                        key={preset.hhmm}
                        type="button"
                        onClick={() => setNewTimeHHMM(preset.hhmm)}
                        className={`min-h-[38px] px-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                          active
                            ? 'theme-bg-soft theme-border theme-text font-bold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Choose Specific Dhikr Chapter */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    اختر الذكر أو الباب
                  </span>
                  {selectedNewChapter && (
                    <span className="text-xs theme-text font-bold truncate max-w-[60%]">
                      {selectedNewChapter.title}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_CHAPTER_IDS.map((chId) => {
                    const ch = HISN_CHAPTER_BY_ID[chId];
                    if (!ch) return null;
                    const active = newChapterId === chId;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => setNewChapterId(chId)}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                          active
                            ? 'theme-bg text-white border-transparent font-bold'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {ch.title}
                      </button>
                    );
                  })}
                </div>

                {/* Search All 136 Chapters */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={chapterSearch}
                    onChange={(e) => setChapterSearch(e.target.value)}
                    placeholder="ابحث في جميع أبواب الأذكار..."
                    className="w-full min-h-[42px] pr-10 pl-10 rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500"
                  />
                  {chapterSearch && (
                    <button
                      type="button"
                      onClick={() => setChapterSearch('')}
                      aria-label="مسح البحث"
                      className="absolute left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="max-h-44 overflow-y-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredChapters.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      لم يتم العثور على باب مطابق للبحث.
                    </p>
                  ) : (
                    filteredChapters.map((chapter) => {
                      const selected = newChapterId === chapter.id;
                      const catTitle = HISN_CATEGORY_BY_ID[chapter.categoryId]?.title ?? '';
                      return (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => setNewChapterId(chapter.id)}
                          className={`w-full min-h-[46px] px-3.5 py-2.5 text-right flex items-center justify-between gap-3 transition-colors ${
                            selected
                              ? 'theme-bg-soft'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2.5">
                            <BookOpen
                              className={`w-4 h-4 shrink-0 ${
                                selected ? 'theme-text' : 'text-slate-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <p
                                className={`text-xs sm:text-sm font-bold truncate ${
                                  selected
                                    ? 'theme-text'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {chapter.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {catTitle} ·{' '}
                                {formatArabicCount(
                                  chapter.items.length,
                                  'ذكر',
                                  'ذكران',
                                  'أذكار',
                                  'ذكراً',
                                  settings.useArabicDigits
                                )}
                              </p>
                            </div>
                          </div>
                          {selected && <Check className="w-4 h-4 theme-text shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. Optional Short Reminder Note */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-reminder-note"
                  className="text-sm font-bold text-slate-900 dark:text-slate-100"
                >
                  ملاحظة تذكيرية (اختياري)
                </label>
                <input
                  id="new-reminder-note"
                  type="text"
                  maxLength={80}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="مثال: بعد صلاة الفجر، أو قبل النوم بخشوع..."
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500"
                />
              </div>
            </div>

            {/* Footer Submit Button */}
            <div className="px-4 pt-4 pb-safe-sheet border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl theme-bg text-white text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
              >
                حفظ وجدولة التنبيه اليومي
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 6-Color Theme Picker Bottom Sheet */}
      <ThemePickerSheet
        open={colorSheetOpen}
        selectedAccent={settings.accentColor}
        onApply={(accentColor) => {
          const themeObj =
            ACCENT_THEMES.find((t) => t.id === accentColor) ?? ACCENT_THEMES[0];
          onUpdateSettings({ accentColor });
          onNotify(`تم تغيير لون الواجهة إلى ${themeObj.name}`);
        }}
        onClose={() => setColorSheetOpen(false)}
      />

      {/* Atomic JSON Backup Validation & Restore Modal */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 pb-safe bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-restore-dialog-title"
          onClick={() => {
            if (!backupBusy) setPendingRestore(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    pendingRestore.validation.valid
                      ? 'theme-bg-soft theme-text'
                      : 'bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400'
                  }`}
                >
                  {pendingRestore.validation.valid ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2
                    id="backup-restore-dialog-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    {pendingRestore.validation.valid
                      ? 'تأكيد استعادة النسخة الاحتياطية'
                      : 'تعذر قبول ملف النسخة الاحتياطية'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                    {pendingRestore.fileName}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={backupBusy}
                onClick={() => setPendingRestore(null)}
                aria-label="إغلاق"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {pendingRestore.validation.valid ? (
              <>
                <div className="rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/80 dark:border-slate-800 p-3.5 text-xs space-y-1.5 text-slate-700 dark:text-slate-200">
                  <p>
                    <span className="font-bold">تاريخ النسخة:</span>{' '}
                    <span dir="ltr" className="tabular-nums">
                      {d(pendingRestore.validation.payload.createdAt.slice(0, 10))}
                    </span>
                  </p>
                  <p>
                    <span className="font-bold">إصدار التطبيق:</span>{' '}
                    <span dir="ltr">{pendingRestore.validation.payload.appVersion}</span>
                  </p>
                  <p className="tabular-nums">
                    <span className="font-bold">الأبواب المفضلة:</span>{' '}
                    {d(pendingRestore.validation.sanitizedState.favorites.length)}
                    {' · '}
                    <span className="font-bold">التسبيح الإجمالي:</span>{' '}
                    {d(pendingRestore.validation.sanitizedState.tasbeeh.lifetimeTotal)}
                  </p>
                </div>

                <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-900/50 rounded-xl px-3.5 py-2.5">
                  سيتم استبدال الإعدادات والتذكيرات والمفضلة والسبحة الحالية بمحتوى هذه النسخة دفعة واحدة.
                </p>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={handleConfirmRestore}
                    className="flex-1 min-h-[44px] px-4 rounded-2xl theme-bg text-white text-sm font-bold disabled:opacity-50"
                  >
                    {backupBusy ? 'جاري الاستعادة...' : 'استعادة الآن'}
                  </button>
                  <button
                    type="button"
                    disabled={backupBusy}
                    onClick={() => setPendingRestore(null)}
                    className="min-h-[44px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 disabled:opacity-50"
                  >
                    إلغاء
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 p-3.5 space-y-1.5 text-xs text-red-700 dark:text-red-300 max-h-48 overflow-y-auto">
                  {pendingRestore.validation.errors.map((err, idx) => (
                    <p key={idx}>• {err}</p>
                  ))}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  لم يتم تعديل أي من بياناتك الحالية.
                </p>
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="w-full min-h-[44px] rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-bold text-slate-800 dark:text-slate-100"
                >
                  حسناً
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sharia & Astronomical Methodology Modal */}
      {methodologyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="methodology-dialog-title"
          onClick={() => setMethodologyOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 theme-bg-soft theme-text">
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="methodology-dialog-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    منهجية التوثيق والمراجعة الشرعية
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ضوابط النصوص والأحاديث والمواقيت الفلكية في التطبيق
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMethodologyOpen(false)}
                aria-label="إغلاق"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              <section className="rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  ١. التوثيق الشرعي للأذكار
                </h3>
                <p>
                  يعتمد التطبيق في متنه الرئيس على أبواب كتاب «حصن المسلم» ({d(136)} باباً و{d(241)} ذكراً) مع عرض المصدر والفضل في قارئ الأذكار.
                </p>
                <p>
                  لا يُجتهد في إضافة أو استنتاج أي درجة حديثية غير منصوص عليها صراحةً في المصدر؛ وتظهر شارة التوثيق فقط عند نصّها الواضح (مثل: «قرآن كريم»، «متفق عليه»، «صحيح البخاري»، «صحيح مسلم»، أو تصحيح الألباني).
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  تُصدَّر جميع الأذكار والاقتباسات للمراجعة الشرعية الدقيقة قُبيل الإطلاق الرسمي على Google Play.
                </p>
              </section>

              <section className="rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  ٢. الحساب الفلكي لمواقيت الصلاة في ليبيا
                </h3>
                <p>
                  المنطقة الزمنية المعتمدة: <span dir="ltr" className="font-mono text-xs">{LIBYA_AWQAF_CONFIG.timezone}</span> (توقيت ثابت UTC+{d(LIBYA_AWQAF_CONFIG.utcOffsetHours)} دون تغيير صيفي)، والزوايا: الفجر{' '}
                  <span dir="ltr">{d(LIBYA_AWQAF_CONFIG.fajrAngleDeg)}°</span>، والعشاء{' '}
                  <span dir="ltr">{d(LIBYA_AWQAF_CONFIG.ishaAngleDeg)}°</span>، والشروق والغروب{' '}
                  <span dir="ltr">{d(Math.abs(LIBYA_AWQAF_CONFIG.sunriseSunsetAngleDeg))}°</span>، والعصر بمذهب الجمهور (معامل ظل {d(LIBYA_AWQAF_CONFIG.asrShadowFactor)}).
                </p>
                <p className="tabular-nums text-slate-600 dark:text-slate-300">
                  دقائق الاحتياط المطبّقة مبدئياً بانتظار اعتماد المختص الفلكي: الفجر +{d(LIBYA_AWQAF_CONFIG.offsetsMinutes.fajr)}د · الشروق {d(LIBYA_AWQAF_CONFIG.offsetsMinutes.sunrise)}د · الظهر +{d(LIBYA_AWQAF_CONFIG.offsetsMinutes.dhuhr)}د · العصر {d(LIBYA_AWQAF_CONFIG.offsetsMinutes.asr)}د · المغرب +{d(LIBYA_AWQAF_CONFIG.offsetsMinutes.maghrib)}د · العشاء +{d(LIBYA_AWQAF_CONFIG.offsetsMinutes.isha)}د.
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  يبدأ وقت صلاة الضحى بعد الشروق بـ {d(LIBYA_AWQAF_CONFIG.duhaAfterSunriseMinutes)} دقيقة، وينتهي قبل الظهر المعدّل بـ {d(LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes)} دقائق (ويمتد الثلث الأخير من الليل من ثُلثي الليل بين المغرب والفجر حتى أذان الفجر).
                </p>
              </section>

              <section className="rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  ٣. التقويم الهجري وبوصلة القبلة
                </h3>
                <p>
                  يُحسب التاريخ الهجري والأيام البيض وفق تقويم أم القرى مع بديل حسابي حتمي عند الحاجة، ويتبدّل التاريخ في التطبيق عند منتصف الليل ({d('00:00')}) بتوقيت ليبيا (وقد تختلف الرؤية الهلالية الشرعية بيوم).
                </p>
                <p>
                  تستخدم بوصلة القبلة حساس الدوران مع تعويض الإمالة ثلاثي الأبعاد وتصحيح الانحراف المغناطيسي المحلي لليبيا لإظهار الاتجاه نحو الشمال الحقيقي.
                </p>
              </section>
            </div>

            <button
              type="button"
              onClick={() => setMethodologyOpen(false)}
              className="w-full min-h-[44px] rounded-2xl theme-bg text-white text-sm font-bold"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
