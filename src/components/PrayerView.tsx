import { memo, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Calendar,
  Check,
  Clock,
  HeartHandshake,
  MapPin,
  Moon,
  MoonStar,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import {
  DuhaAlarmMode,
  QiyamAlarmMode,
  ReminderSettings,
} from '../hooks/useAdhkarStore';
import {
  DailyPrayersSchedule,
  DuhaSchedule,
  formatLibyaClockNow,
  formatLibyaDates,
  formatMinutesTo12h,
  getLibyaDateParts,
  getLibyaWeekdayIndex,
  parseHHMMToMinutes,
  PrayerId,
  QiyamSchedule,
  WhiteDaysInfo,
} from '../utils/libyaTime';
import { NotificationPermStatus } from '../utils/nativeNotifications';
import { formatDigits } from '../utils/themeAndDigits';
import { LibyanCityPicker } from './LibyanCityPicker';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';

export interface PrayerViewProps {
  readonly now: Date;
  readonly useArabicDigits: boolean;
  readonly reminders: ReminderSettings;
  readonly notificationPermission: NotificationPermStatus;
  readonly dailyPrayers: DailyPrayersSchedule;
  readonly duhaSchedule: DuhaSchedule;
  readonly qiyamSchedule: QiyamSchedule;
  readonly whiteDaysInfo: WhiteDaysInfo;
  readonly resolvedDuhaHHMM: string;
  readonly resolvedQiyamHHMM: string;
  readonly onUpdateReminders: (patch: Partial<ReminderSettings>) => void;
  readonly onTogglePrayerAlert: (prayerId: PrayerId) => void;
  readonly onToggleNotifications: (enabled: boolean) => Promise<{
    enabled: boolean;
    permission: NotificationPermStatus;
    scheduledCount: number;
  }>;
  readonly onOpenNotificationSettings: () => Promise<boolean>;
  readonly onTestDuhaAlarm: () => void;
  readonly onTestQiyamAlarm: () => void;
  readonly onTestWhiteDaysAlarm: () => void;
  readonly onTestMonThuFastingAlarm: () => void;
  readonly onTestFridayDuaAlarm: () => void;
  readonly onTestFridayKahfAlarm: () => void;
  readonly onNotify: (message: string) => void;
}

const DUHA_MODE_OPTIONS: { id: DuhaAlarmMode; label: string }[] = [
  { id: 'start', label: 'بداية الضحى' },
  { id: 'best', label: 'أفضل وقت (الأوابين)' },
  { id: 'before_end_30', label: 'قبل النهاية بـ 30 د' },
  { id: 'custom', label: 'وقت مخصص' },
];

const QIYAM_MODE_OPTIONS: { id: QiyamAlarmMode; label: string }[] = [
  { id: 'last_third', label: 'بداية الثلث الأخير' },
  { id: 'before_fajr_60', label: 'قبل الفجر بساعة' },
  { id: 'before_fajr_30', label: 'قبل الفجر بـ 30 د' },
  { id: 'custom', label: 'وقت مخصص' },
];

function getPrayerIcon(id: PrayerId) {
  switch (id) {
    case 'fajr':
      return Sunrise;
    case 'sunrise':
      return Sun;
    case 'dhuhr':
      return Sun;
    case 'asr':
      return Sun;
    case 'maghrib':
      return Sunset;
    case 'isha':
      return Moon;
  }
}

export const PrayerView = memo(function PrayerView({
  now,
  useArabicDigits,
  reminders,
  notificationPermission,
  dailyPrayers,
  duhaSchedule,
  qiyamSchedule,
  whiteDaysInfo,
  resolvedDuhaHHMM,
  resolvedQiyamHHMM,
  onUpdateReminders,
  onTogglePrayerAlert,
  onToggleNotifications,
  onOpenNotificationSettings,
  onTestDuhaAlarm,
  onTestQiyamAlarm,
  onTestWhiteDaysAlarm,
  onTestMonThuFastingAlarm,
  onTestFridayDuaAlarm,
  onTestFridayKahfAlarm,
  onNotify,
}: Readonly<PrayerViewProps>) {
  const [notifBusy, setNotifBusy] = useState(false);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);
  const libyaParts = getLibyaDateParts(now);
  const dateKey = libyaParts.dateKey;
  const minuteKey = `${dateKey}-${libyaParts.hour}-${libyaParts.minute}`;
  const dates = useMemo(() => formatLibyaDates(now), [dateKey]);
  const libyaClock = useMemo(() => formatLibyaClockNow(now), [minuteKey]);
  const resolvedDuhaLabel = formatMinutesTo12h(parseHHMMToMinutes(resolvedDuhaHHMM));
  const resolvedQiyamLabel = formatMinutesTo12h(parseHHMMToMinutes(resolvedQiyamHHMM));
  const weekdayIdx = useMemo(() => getLibyaWeekdayIndex(now), [dateKey]);
  const ishaEntry = dailyPrayers.prayers.find((p) => p.id === 'isha');
  const maghribEntry = dailyPrayers.prayers.find((p) => p.id === 'maghrib');
  const monThuAlertTime12h = formatMinutesTo12h(
    ishaEntry ? (ishaEntry.minutes - 10 + 1440) % 1440 : 19 * 60 + 30
  );
  const fridayLeadMins = reminders.fridayDuaMinutesBeforeMaghrib || 30;
  const fridayDuaAlertTime12h = formatMinutesTo12h(
    maghribEntry ? (maghribEntry.minutes - fridayLeadMins + 1440) % 1440 : 17 * 60 + 45
  );
  const kahfTimeHHMM = reminders.fridayKahfTime || '11:00';
  const fridayKahfAlertTime12h = formatMinutesTo12h(parseHHMMToMinutes(kahfTimeHHMM));

  const showEnableNotifCard =
    !reminders.notificationsEnabled || notificationPermission !== 'granted';

  const handleEnableNotifications = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      if (notificationPermission === 'denied') {
        await onOpenNotificationSettings();
        return;
      }
      const res = await onToggleNotifications(true);
      if (res.enabled) {
        onNotify('تم تشغيل الإشعارات بنجاح');
      } else if (res.permission === 'denied') {
        onNotify('تم رفض إذن الإشعارات — يمكنك السماح بها من إعدادات أندرويد');
      }
    } finally {
      setNotifBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Curved Theme Header with City, Hijri Date & Live Second-by-Second Next Prayer Card */}
      <header className="relative overflow-hidden rounded-b-[2rem] theme-header-gradient text-white px-5 pt-safe-header pb-7 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full text-white" />

        <div className="relative z-10 max-w-4xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-white/85">
                <MapPin className="w-3.5 h-3.5" />
                <span>توقيت ليبيا · {dailyPrayers.city.name}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{d(libyaClock)}</span>
              </div>
              <h1 className="text-2xl font-bold mt-1">مواقيت الصلاة</h1>
              <p className="text-xs sm:text-sm text-white/80 mt-0.5 tabular-nums">
                {d(dates.hijri || dates.gregorian)}
              </p>
            </div>

            <LibyanCityPicker
              cityId={reminders.cityId}
              useArabicDigits={useArabicDigits}
              variant="header"
              onSelectCity={(city) => {
                onUpdateReminders({ cityId: city.id });
                onNotify(`تم ضبط المواقيت على ${city.name}`);
              }}
            />
          </div>

          {/* Prominent Next Prayer Card with Live HH:MM:SS Countdown */}
          <div className="rounded-2xl bg-white/15 border border-white/20 backdrop-blur-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-white/85 inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-200 animate-pulse shrink-0" />
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {dailyPrayers.nextPrayerIsTomorrow
                    ? 'الصلاة القادمة (فجر الغد)'
                    : 'الصلاة القادمة'}
                </span>
              </p>
              <div className="flex items-baseline gap-3">
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  {dailyPrayers.nextPrayer.name}
                </h2>
                <span className="text-base sm:text-lg font-medium text-white/90 tabular-nums">
                  {d(dailyPrayers.nextPrayer.time12h)}
                </span>
              </div>
            </div>

            <div className="text-right sm:text-left">
              <p className="text-xs text-white/80">الوقت المتبقي</p>
              <p className="text-3xl sm:text-4xl font-bold tabular-nums tracking-wider text-amber-200 mt-0.5">
                <span dir="ltr" className="inline-block">
                  {d(dailyPrayers.countdownHHMMSS)}
                </span>
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        {showEnableNotifCard && (
          <section
            aria-label="تشغيل إشعارات النظام"
            className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  تشغيل إشعارات النظام
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {notificationPermission === 'denied'
                    ? 'إذن الإشعارات مرفوض في إعدادات الجهاز — اسمح بها لاستلام التنبيهات'
                    : 'فعّل الإشعارات لتصلك تنبيهات الصلوات والأذكار في أوقاتها تلقائياً'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={notifBusy}
              onClick={handleEnableNotifications}
              className="min-h-[40px] px-4 rounded-xl theme-bg text-white text-xs font-bold whitespace-nowrap shrink-0 active:scale-95 transition-transform disabled:opacity-50"
            >
              {notificationPermission === 'denied' ? 'فتح الإعدادات' : 'تشغيل الإشعارات'}
            </button>
          </section>
        )}

        {/* 6 Daily Prayers List with Interactive Bell Toggle */}
        <section aria-labelledby="six-prayers-heading" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2
              id="six-prayers-heading"
              className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              صلوات اليوم
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              اضغط على الجرس لتفعيل التنبيه أو كتمه
            </span>
          </div>

          <div className="space-y-2.5">
            {dailyPrayers.prayers.map((prayer) => {
              const Icon = getPrayerIcon(prayer.id);
              const alertOn = reminders.prayerAlerts[prayer.id];
              return (
                <div
                  key={prayer.id}
                  className={`rounded-2xl px-4 py-3.5 flex items-center justify-between gap-4 border transition-all ${
                    prayer.isNext
                      ? 'theme-bg text-white border-transparent shadow-sm'
                      : 'bg-app-surface dark:bg-app-surface-dark border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        prayer.isNext
                          ? 'bg-white/18 text-white'
                          : 'theme-bg-soft theme-text'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-base font-bold leading-tight">{prayer.name}</p>
                      {prayer.isNext && (
                        <p className="text-[11px] text-white/85 mt-0.5">
                          الصلاة القادمة
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-base sm:text-lg font-bold tabular-nums ${
                        prayer.isNext
                          ? 'text-white'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {d(prayer.time12h)}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        onTogglePrayerAlert(prayer.id);
                        onNotify(
                          alertOn
                            ? `تم كتم تنبيه ${prayer.name}`
                            : `تم تفعيل تنبيه ${prayer.name}`
                        );
                      }}
                      aria-label={alertOn ? `كتم تنبيه ${prayer.name}` : `تفعيل تنبيه ${prayer.name}`}
                      aria-pressed={alertOn}
                      className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl transition-colors ${
                        prayer.isNext
                          ? alertOn
                            ? 'bg-white/22 text-white hover:bg-white/30'
                            : 'bg-white/10 text-white/60 hover:bg-white/20'
                          : alertOn
                          ? 'theme-bg-soft theme-text'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {alertOn ? (
                        <Bell className="w-[18px] h-[18px]" />
                      ) : (
                        <BellOff className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 tabular-nums">
            {d('الحساب وفق تقويم الهيئة العامة للأوقاف الليبية (الفجر 19.5° · العشاء 17.5° · العصر المالكي)')}
          </p>
        </section>

        {/* Sunnah Timers & Reminders Section: Duha Timer, Qiyam al-Layl, White Days & Weekly Sunnah */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Live Duha Prayer Timer Card */}
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100/90 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    مؤقت صلاة الضحى
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {duhaSchedule.statusText}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.duhaEnabled}
                onClick={() => {
                  const next = !reminders.duhaEnabled;
                  onUpdateReminders({ duhaEnabled: next });
                  onNotify(
                    next
                      ? `تم تفعيل منبّه صلاة الضحى (${d(resolvedDuhaLabel)})`
                      : 'تم إيقاف منبّه صلاة الضحى'
                  );
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  reminders.duhaEnabled
                    ? 'theme-bg text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {reminders.duhaEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>{reminders.duhaEnabled ? 'مفعّل' : 'متوقف'}</span>
              </button>
            </div>

            {/* Live HH:MM:SS Countdown Box */}
            <div
              className={`rounded-xl p-3.5 space-y-2.5 border ${
                duhaSchedule.isCurrentlyDuha
                  ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/60'
                  : 'bg-app-inset dark:bg-app-inset-dark border-slate-200/60 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {duhaSchedule.countdownCaption}
                  </p>
                  <p
                    className={`text-2xl font-bold tabular-nums tracking-wider mt-0.5 text-right ${
                      duhaSchedule.isCurrentlyDuha
                        ? 'text-amber-600 dark:text-amber-300'
                        : 'theme-text'
                    }`}
                  >
                    <span dir="ltr" className="inline-block">
                      {d(duhaSchedule.countdownHHMMSS)}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                    منبّه الضحى: {d(resolvedDuhaLabel)} · {duhaSchedule.city.name}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onTestDuhaAlarm}
                  className="min-h-[40px] px-3 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <BellRing className="w-3.5 h-3.5 theme-text" />
                  <span>تجربة</span>
                </button>
              </div>

              {duhaSchedule.isCurrentlyDuha && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-amber-200/70 dark:bg-amber-900/50 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 dark:bg-amber-400 transition-all duration-500"
                      style={{ width: `${duhaSchedule.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 tabular-nums">
                    انقضى {d(duhaSchedule.progressPercent)}% من وقت صلاة الضحى
                  </p>
                </div>
              )}
            </div>

            {/* Start / Best / End Window Strip */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-800 p-2">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">بداية الضحى</p>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {d(duhaSchedule.startLabel)}
                </p>
              </div>
              <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-800 p-2">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">أفضل وقته</p>
                <p className="text-xs font-bold theme-text tabular-nums mt-0.5">
                  {d(duhaSchedule.bestLabel)}
                </p>
              </div>
              <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-800 p-2">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">نهاية الضحى</p>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {d(duhaSchedule.endLabel)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DUHA_MODE_OPTIONS.map((opt) => {
                const active = reminders.duhaMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateReminders({ duhaMode: opt.id })}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'theme-bg-soft theme-border theme-text font-bold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d(opt.label)}
                  </button>
                );
              })}
            </div>

            {reminders.duhaMode === 'custom' && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <label
                  htmlFor="prayer-duha-custom-time"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  الساعة (توقيت ليبيا)
                </label>
                <input
                  id="prayer-duha-custom-time"
                  type="time"
                  dir="ltr"
                  value={reminders.duhaCustomTime}
                  onChange={(e) => {
                    if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                      onUpdateReminders({ duhaCustomTime: e.target.value });
                    }
                  }}
                  className="min-h-[38px] px-2.5 rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            )}
          </div>

          {/* Qiyam al-Layl Card */}
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <MoonStar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    قيام الليل (الثلث الأخير)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    الثلث الأخير: {d(qiyamSchedule.lastThirdLabel)} · منتصف الليل:{' '}
                    {d(qiyamSchedule.midnightLabel)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.qiyamEnabled}
                onClick={() => {
                  const next = !reminders.qiyamEnabled;
                  onUpdateReminders({ qiyamEnabled: next });
                  onNotify(
                    next
                      ? `تم تفعيل منبّه قيام الليل (${d(resolvedQiyamLabel)})`
                      : 'تم إيقاف منبّه قيام الليل'
                  );
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  reminders.qiyamEnabled
                    ? 'theme-bg text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {reminders.qiyamEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>{reminders.qiyamEnabled ? 'مفعّل' : 'متوقف'}</span>
              </button>
            </div>

            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  موعد منبّه قيام الليل
                </p>
                <p className="text-xl font-bold tabular-nums theme-text">
                  {d(resolvedQiyamLabel)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {d(qiyamSchedule.countdownText)}
                </p>
              </div>
              <button
                type="button"
                onClick={onTestQiyamAlarm}
                className="min-h-[40px] px-3 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <BellRing className="w-3.5 h-3.5 theme-text" />
                <span>تجربة</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {QIYAM_MODE_OPTIONS.map((opt) => {
                const active = reminders.qiyamMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateReminders({ qiyamMode: opt.id })}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'theme-bg-soft theme-border theme-text font-bold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d(opt.label)}
                  </button>
                );
              })}
            </div>

            {reminders.qiyamMode === 'custom' && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <label
                  htmlFor="prayer-qiyam-custom-time"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  الساعة (توقيت ليبيا)
                </label>
                <input
                  id="prayer-qiyam-custom-time"
                  type="time"
                  dir="ltr"
                  value={reminders.qiyamCustomTime}
                  onChange={(e) => {
                    if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                      onUpdateReminders({ qiyamCustomTime: e.target.value });
                    }
                  }}
                  className="min-h-[38px] px-2.5 rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            )}
          </div>

          {/* White Days Alarm Card */}
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    منبّه الأيام البيض
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {d(whiteDaysInfo.headline)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.whiteDaysEnabled}
                onClick={() => {
                  const next = !reminders.whiteDaysEnabled;
                  onUpdateReminders({ whiteDaysEnabled: next });
                  onNotify(
                    next
                      ? 'تم تفعيل التذكير الشهري بالأيام البيض'
                      : 'تم إيقاف منبّه الأيام البيض'
                  );
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  reminders.whiteDaysEnabled
                    ? 'theme-bg text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {reminders.whiteDaysEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>{reminders.whiteDaysEnabled ? 'مفعّل' : 'متوقف'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {whiteDaysInfo.days.map((entry) => (
                <div
                  key={entry.dateKey}
                  className={`rounded-xl p-2.5 text-center border ${
                    entry.isToday
                      ? 'theme-bg text-white border-transparent'
                      : 'bg-app-inset dark:bg-app-inset-dark border-slate-200/70 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <p className="text-xs font-bold tabular-nums">
                    {d(entry.hijriDay)} {entry.hijriMonthName}
                  </p>
                  <p className={`text-[10px] mt-0.5 ${entry.isToday ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>
                    {entry.weekdayAr}
                  </p>
                  <p className={`text-[10px] tabular-nums ${entry.isToday ? 'text-amber-200 font-bold' : 'text-slate-500 dark:text-slate-400'}`}>
                    {d(entry.gregorianLabel)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateReminders({ whiteDaysNotifyEve: !reminders.whiteDaysNotifyEve })
                  }
                  className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      reminders.whiteDaysNotifyEve
                        ? 'theme-bg border-transparent text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {reminders.whiteDaysNotifyEve && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span>تذكير ليلة {d(12)} هجري</span>
                </button>
                <input
                  type="time"
                  dir="ltr"
                  aria-label="وقت تذكير ليلة الأيام البيض"
                  value={reminders.whiteDaysEveTime}
                  disabled={!reminders.whiteDaysNotifyEve}
                  onChange={(e) => {
                    if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                      onUpdateReminders({ whiteDaysEveTime: e.target.value });
                    }
                  }}
                  className="min-h-[34px] px-2 rounded-lg bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-45"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateReminders({ whiteDaysNotifyDays: !reminders.whiteDaysNotifyDays })
                  }
                  className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      reminders.whiteDaysNotifyDays
                        ? 'theme-bg border-transparent text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {reminders.whiteDaysNotifyDays && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span>تذكير صباح أيام {d('13-15')}</span>
                </button>
                <input
                  type="time"
                  dir="ltr"
                  aria-label="وقت تذكير صباح الأيام البيض"
                  value={reminders.whiteDaysMorningTime}
                  disabled={!reminders.whiteDaysNotifyDays}
                  onChange={(e) => {
                    if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                      onUpdateReminders({ whiteDaysMorningTime: e.target.value });
                    }
                  }}
                  className="min-h-[34px] px-2 rounded-lg bg-app-inset dark:bg-app-inset-dark border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-45"
                />
              </div>

              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={onTestWhiteDaysAlarm}
                  className="min-h-[34px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  <BellRing className="w-3.5 h-3.5 theme-text" />
                  <span>تجربة</span>
                </button>
              </div>
            </div>
          </div>

          {/* Monday & Thursday Fasting Reminder Card (Every Sunday & Wednesday, 10 mins before Isha) */}
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    تذكير صيام الاثنين والخميس
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    كل أحد وأربعاء قبل صلاة العشاء بـ {d(10)} دقائق
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.monThuFastingEnabled}
                onClick={() => {
                  const next = !reminders.monThuFastingEnabled;
                  onUpdateReminders({ monThuFastingEnabled: next });
                  onNotify(
                    next
                      ? `تم تفعيل تذكير صيام الاثنين والخميس (${d(monThuAlertTime12h)})`
                      : 'تم إيقاف تذكير صيام الاثنين والخميس'
                  );
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  reminders.monThuFastingEnabled
                    ? 'theme-bg text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {reminders.monThuFastingEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>{reminders.monThuFastingEnabled ? 'مفعّل' : 'متوقف'}</span>
              </button>
            </div>

            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  وقت الإشعار (قبل العشاء بـ {d(10)} د)
                </p>
                <p className="text-xl font-bold tabular-nums theme-text">
                  {d(monThuAlertTime12h)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {weekdayIdx === 0
                    ? 'اليوم الأحد — يُذكّرك الليلة بصيام الاثنين غداً'
                    : weekdayIdx === 3
                    ? 'اليوم الأربعاء — يُذكّرك الليلة بصيام الخميس غداً'
                    : `العشاء اليوم الساعة ${d(ishaEntry?.time12h ?? '')} · ${dailyPrayers.city.name}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onTestMonThuFastingAlarm}
                className="min-h-[40px] px-3 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <BellRing className="w-3.5 h-3.5 theme-text" />
                <span>تجربة</span>
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              تذكير أسبوعي تلقائي كل يوم أحد وأربعاء لتبييت نية صيام الاثنين والخميس.
            </p>
          </div>

          {/* Friday Pre-Maghrib Dua Reminder Card (Every Friday before Maghrib) */}
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    ساعة الاستجابة يوم الجمعة
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    تذكير كل جمعة قبل المغرب بأن الدعاء مستجاب
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.fridayDuaEnabled}
                onClick={() => {
                  const next = !reminders.fridayDuaEnabled;
                  onUpdateReminders({ fridayDuaEnabled: next });
                  onNotify(
                    next
                      ? `تم تفعيل تذكير ساعة الاستجابة يوم الجمعة (${d(fridayDuaAlertTime12h)})`
                      : 'تم إيقاف تذكير ساعة الاستجابة يوم الجمعة'
                  );
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  reminders.fridayDuaEnabled
                    ? 'theme-bg text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {reminders.fridayDuaEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>{reminders.fridayDuaEnabled ? 'مفعّل' : 'متوقف'}</span>
              </button>
            </div>

            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  موعد التذكير (قبل المغرب بـ {d(fridayLeadMins)} د)
                </p>
                <p className="text-xl font-bold tabular-nums theme-text">
                  {d(fridayDuaAlertTime12h)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {weekdayIdx === 5
                    ? `اليوم الجمعة — المغرب الساعة ${d(maghribEntry?.time12h ?? '')}`
                    : `المغرب اليوم الساعة ${d(maghribEntry?.time12h ?? '')} · ${dailyPrayers.city.name}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onTestFridayDuaAlarm}
                className="min-h-[40px] px-3 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <BellRing className="w-3.5 h-3.5 theme-text" />
                <span>تجربة</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[15, 30, 45, 60].map((mins) => {
                const active = fridayLeadMins === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdateReminders({ fridayDuaMinutesBeforeMaghrib: mins })}
                    className={`min-h-[38px] px-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      active
                        ? 'theme-bg-soft theme-border theme-text font-bold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    قبل {d(mins)} د
                  </button>
                );
              })}
            </div>
          </div>

          {/* Friday Surah Al-Kahf Reminder Card (Every Friday at 11:00 AM Libya Time) */}
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    تذكير بقراءة سورة الكهف
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    كل يوم جمعة الساعة {d(fridayKahfAlertTime12h)} بتوقيت ليبيا
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={reminders.fridayKahfEnabled}
                onClick={() => {
                  const next = !reminders.fridayKahfEnabled;
                  onUpdateReminders({ fridayKahfEnabled: next });
                  onNotify(
                    next
                      ? `تم تفعيل تذكير سورة الكهف كل جمعة (${d(fridayKahfAlertTime12h)})`
                      : 'تم إيقاف تذكير سورة الكهف'
                  );
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  reminders.fridayKahfEnabled
                    ? 'theme-bg text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {reminders.fridayKahfEnabled ? (
                  <Bell className="w-3.5 h-3.5" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>{reminders.fridayKahfEnabled ? 'مفعّل' : 'متوقف'}</span>
              </button>
            </div>

            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  موعد التذكير الأسبوعي (يوم الجمعة)
                </p>
                <p className="text-xl font-bold tabular-nums theme-text">
                  {d(fridayKahfAlertTime12h)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {weekdayIdx === 5
                    ? 'اليوم الجمعة — لا تنسَ قراءة سورة الكهف لتنال النور ما بين الجمعتين'
                    : `تذكير تلقائي كل يوم جمعة · ${dailyPrayers.city.name}`}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="time"
                  dir="ltr"
                  aria-label="وقت تذكير سورة الكهف يوم الجمعة"
                  value={kahfTimeHHMM}
                  onChange={(e) => {
                    if (!/^\d{2}:\d{2}$/.test(e.target.value)) return;
                    onUpdateReminders({ fridayKahfTime: e.target.value });
                    const formatted = formatMinutesTo12h(parseHHMMToMinutes(e.target.value));
                    onNotify(`تم ضبط تذكير سورة الكهف على ${d(formatted)} كل جمعة`);
                  }}
                  className="min-h-[40px] px-2.5 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={onTestFridayKahfAlarm}
                  className="min-h-[40px] px-3 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BellRing className="w-3.5 h-3.5 theme-text" />
                  <span>تجربة</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
});
