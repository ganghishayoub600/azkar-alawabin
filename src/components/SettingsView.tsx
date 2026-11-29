import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  AlignJustify,
  Bell,
  BellRing,
  BookOpen,
  Check,
  ChevronLeft,
  Clock,
  Hash,
  MapPin,
  Moon,
  Palette,
  Plus,
  Search,
  Sun,
  Trash2,
  Type,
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
import {
  CustomAdhkarReminder,
  ReminderSettings,
  UserSettings,
} from '../hooks/useAdhkarStore';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../utils/alarmAudio';
import {
  formatMinutesTo12h,
  parseHHMMToMinutes,
} from '../utils/libyaTime';
import {
  ACCENT_THEMES,
  formatDigits,
  matchesArabicTokens,
  SACRED_FONT_OPTIONS,
  tokenizeArabicQuery,
} from '../utils/themeAndDigits';
import { LibyanCityPicker } from './LibyanCityPicker';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';

interface SettingsViewProps {
  settings: UserSettings;
  reminders: ReminderSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onUpdateReminders: (patch: Partial<ReminderSettings>) => void;
  onAddCustomReminder: (chapterId: string, timeHHMM: string, note?: string) => void;
  onUpdateCustomReminder: (
    id: string,
    patch: Partial<Pick<CustomAdhkarReminder, 'chapterId' | 'timeHHMM' | 'enabled' | 'note'>>
  ) => void;
  onRemoveCustomReminder: (id: string) => void;
  onTestCustomReminder: (id: string) => void;
  onOpenChapter: (chapterId: string) => void;
  onNotify: (message: string) => void;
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
  onUpdateSettings,
  onUpdateReminders,
  onAddCustomReminder,
  onUpdateCustomReminder,
  onRemoveCustomReminder,
  onTestCustomReminder,
  onOpenChapter,
  onNotify,
}: SettingsViewProps) {
  const [colorSheetOpen, setColorSheetOpen] = useState(false);
  const [addReminderOpen, setAddReminderOpen] = useState(false);
  const [newChapterId, setNewChapterId] = useState<string>('ts-6-istighfar-tawbah');
  const [newTimeHHMM, setNewTimeHHMM] = useState<string>('21:00');
  const [newNote, setNewNote] = useState<string>('');
  const [chapterSearch, setChapterSearch] = useState<string>('');
  const [notifPerm, setNotifPerm] = useState(getBrowserNotificationPermission);

  useEffect(() => {
    if (!addReminderOpen && !colorSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAddReminderOpen(false);
        setColorSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addReminderOpen, colorSheetOpen]);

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

  const handleRequestNotif = async () => {
    const res = await requestBrowserNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') onNotify('تم تفعيل إشعارات المتصفح');
    else if (res === 'denied') onNotify('إشعارات المتصفح مرفوضة في إعدادات الجهاز');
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

  const selectedNewChapter = HISN_CHAPTER_BY_ID[newChapterId];

  return (
    <div className="space-y-6">
      {/* Curved Theme Header */}
      <header className="relative overflow-hidden rounded-b-3xl theme-bg text-white px-5 pt-safe-header pb-7 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full text-white" />
        <div className="relative z-10 max-w-3xl mx-auto">
          <h1 className="text-2xl font-bold">الإعدادات</h1>
          <p className="text-xs sm:text-sm text-white/85 mt-1">
            تخصيص ألوان الواجهة، الخط، الأرقام، وجدولة تنبيهات الأذكار اليومية
          </p>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-5">
        {/* Appearance Card */}
        <section className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 shadow-2xs divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {/* 1. Theme Color Picker Trigger (Opens Bottom Sheet) */}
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

          {/* 2. Light / Dark Mode Switch */}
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
                  {settings.theme === 'dark' ? 'مفعّل — مريح للعين ليلاً' : 'متوقف — الوضع النهاري'}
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

          {/* 3. Arabic Numerals Toggle (0-9 vs ٠-٩) */}
          <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                <Hash className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  صيغة الأرقام
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {settings.useArabicDigits
                    ? 'الأرقام العربية الهندية (٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩)'
                    : 'الأرقام الإنجليزية (0 1 2 3 4 5 6 7 8 9)'}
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
        </section>

        {/* Custom Daily Adhkar Reminders Scheduler Card */}
        <section
          aria-labelledby="custom-adhkar-reminders-title"
          className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="custom-adhkar-reminders-title"
                  className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100"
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
              className="min-h-[42px] px-3.5 rounded-xl theme-bg text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>إضافة تنبيه</span>
            </button>
          </div>

          {reminders.customAdhkarReminders.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                لا توجد تنبيهات يومية مخصصة بعد
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                حدّد أي ذكر من أذكار الأوابين واضبط الوقت المناسب لك بدقة لتتلقى تذكيراً يومياً هادئاً.
              </p>
              <button
                type="button"
                onClick={() => setAddReminderOpen(true)}
                className="min-h-[42px] px-4 rounded-xl theme-bg text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>جدولة أول تنبيه</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reminders.customAdhkarReminders.map((item) => {
                const chapter = HISN_CHAPTER_BY_ID[item.chapterId];
                if (!chapter) return null;
                const categoryTitle = HISN_CATEGORY_BY_ID[chapter.categoryId]?.title ?? '';
                const formatted12h = formatMinutesTo12h(parseHHMMToMinutes(item.timeHHMM));

                return (
                  <div
                    key={item.id}
                    className={`px-4 sm:px-5 py-4 space-y-3 transition-opacity ${
                      item.enabled ? 'opacity-100' : 'opacity-75'
                    }`}
                  >
                    {/* Top Row: Chapter Info + Switch */}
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

                    {/* Bottom Row: Exact Time Input + Readable 12h Label + Test & Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <label className="inline-flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-[#11171D] border border-slate-200 dark:border-slate-700 px-3 min-h-[40px] focus-within:border-[var(--theme-primary)]">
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
                            className="bg-transparent text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none"
                          />
                        </label>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          يومياً · {d(formatted12h)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onTestCustomReminder(item.id)}
                          aria-label={`تجربة تنبيه ${chapter.title}`}
                          title="تجربة التنبيه"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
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

        {/* Reading Typography Card: Sacred Font Family, Font Size (80%-160%), & Line Height */}
        <section className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-6">
          {/* A. Sacred Font Family Selector (Amiri vs Scheherazade New) */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                <Type className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  خط النصوص الشرعية
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  اختر نوع الخط المفضّل لقراءة الأذكار والآيات
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    className={`rounded-2xl p-3.5 text-right border transition-all space-y-1.5 ${
                      selected
                        ? 'theme-bg-soft theme-border'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-bold ${
                          selected ? 'theme-text' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {font.nameAr}{' '}
                        <span className="text-xs font-normal opacity-75">
                          ({font.nameEn})
                        </span>
                      </span>
                      {selected && (
                        <span className="w-5 h-5 rounded-full theme-bg text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                        </span>
                      )}
                    </div>
                    <p
                      className="text-lg text-slate-800 dark:text-slate-100 leading-relaxed"
                      style={{ fontFamily: font.cssFamily }}
                    >
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {font.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* B. Font Size Control (80% - 160%) */}
          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  حجم خط القراءة
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  يُطبّق فوراً على جميع نصوص الأذكار والأدعية
                </p>
              </div>
              <span className="text-base font-bold tabular-nums theme-text">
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
                className="min-h-[40px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40"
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
                className="flex-1 accent-[var(--theme-primary)]"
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
                className="min-h-[40px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-slate-100 disabled:opacity-40"
              >
                أ+
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums px-1">
              <span>{d(80)}%</span>
              <span>{d(100)}%</span>
              <span>{d(120)}%</span>
              <span>{d(140)}%</span>
              <span>{d(160)}%</span>
            </div>
          </div>

          {/* C. Line Height Control for Easier Recitation */}
          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlignJustify className="w-4 h-4 theme-text shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    تباعد الأسطر
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    يمنح التشكيل مساحة مريحة أثناء التلاوة
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold tabular-nums theme-text">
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
              className="w-full accent-[var(--theme-primary)]"
            />

            <div className="grid grid-cols-3 gap-2">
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
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-medium border transition-colors ${
                      isClose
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

          {/* Live Multi-line Sacred Text Preview */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#11171D] border border-slate-200/70 dark:border-slate-800 p-4 sm:p-5 text-right space-y-2">
            <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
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

        {/* Libya Location, Haptics & Notifications */}
        <section className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 shadow-2xs divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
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
                  نغمة هادئة لتنبيهات الأذكار والصلاة وقيام الليل والأيام البيض
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={reminders.soundEnabled}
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

          {/* Browser Notifications */}
          {notifPerm !== 'unsupported' && (
            <div className="min-h-[64px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    إشعارات المتصفح
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {notifPerm === 'granted'
                      ? 'مفعّلة ومسموح بها'
                      : 'لعرض تنبيهات الأذكار والصلاة وقيام الليل والأيام البيض'}
                  </p>
                </div>
              </div>

              {notifPerm === 'granted' ? (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                  <Check className="w-4 h-4" />
                  <span>مفعّلة</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleRequestNotif}
                  className="min-h-[38px] px-3.5 rounded-xl theme-bg text-white text-xs font-bold whitespace-nowrap"
                >
                  تفعيل
                </button>
              )}
            </div>
          )}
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
            className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161D24] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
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

                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 dark:bg-[#11171D] border border-slate-200 dark:border-slate-700 px-4 py-2.5">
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

                {/* Quick Favorite Chapters for أذكار الأوابين */}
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
                    className="w-full min-h-[42px] pr-10 pl-3 rounded-xl bg-slate-50 dark:bg-[#11171D] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--theme-primary)]"
                  />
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
                                {catTitle} · {d(chapter.items.length)}{' '}
                                {chapter.items.length === 1 ? 'ذكر' : 'أذكار'}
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
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#11171D] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--theme-primary)]"
                />
              </div>
            </div>

            {/* Footer Submit Button */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 shrink-0">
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
      {colorSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="color-sheet-title"
          onClick={() => setColorSheetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161D24] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab Handle */}
            <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <h2
                id="color-sheet-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                اختر لون الواجهة
              </h2>
              <button
                type="button"
                onClick={() => setColorSheetOpen(false)}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {ACCENT_THEMES.map((theme) => {
                const selected = settings.accentColor === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ accentColor: theme.id });
                      onNotify(`تم تغيير لون الواجهة إلى ${theme.name}`);
                      setColorSheetOpen(false);
                    }}
                    className={`flex flex-col items-center gap-2.5 p-3.5 rounded-2xl border transition-all ${
                      selected
                        ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/70'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white shadow-sm"
                      style={{ backgroundColor: theme.primary }}
                    >
                      {selected && <Check className="w-6 h-6 stroke-[2.8]" />}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {theme.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
