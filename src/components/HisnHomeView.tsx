import { memo, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Calendar,
  ChevronLeft,
  Clock,
  CloudRain,
  Compass,
  Heart,
  HeartHandshake,
  Home,
  Landmark,
  Moon,
  MoonStar,
  Search,
  Sparkles,
  Stethoscope,
  Sun,
  SunMoon,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  ALL_HISN_CHAPTERS,
  HISN_CATEGORIES,
  HISN_CATEGORY_BY_ID,
  HISN_CHAPTER_BY_ID,
  HISN_CHAPTER_SEARCH_INDEX,
  HisnCategory,
  HisnCategoryId,
} from '../data/azkarData';
import {
  DailyPrayersSchedule,
  DuhaSchedule,
  formatLibyaDates,
  getLibyaDateParts,
  getLibyaTimeOfDayPhase,
  getTimeOfDayPhaseInfo,
  QiyamSchedule,
  TIME_OF_DAY_PHASES,
  TimeOfDayPhaseId,
  WhiteDaysInfo,
} from '../utils/libyaTime';
import {
  formatArabicCount,
  formatDigits,
  matchesArabicTokens,
  tokenizeArabicQuery,
} from '../utils/themeAndDigits';
import { CategoryListView } from './CategoryListView';
import { DhikrReaderView } from './DhikrReaderView';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';
import { ProgressRing } from './ProgressRing';
import { HeaderSkyAtmosphere, PageTimeBackdrop } from './TimeOfDayBackdrop';

type CategorySelection = HisnCategoryId | 'all' | null;

export interface HisnHomeViewProps {
  readonly now: Date;
  readonly counts: Record<string, number>;
  readonly favoriteChapterIds: string[];
  readonly fontScalePercent: number;
  readonly useArabicDigits: boolean;
  readonly hapticsEnabled: boolean;
  readonly feedbackMuted: boolean;
  readonly autoScrollNext: boolean;
  readonly overallDailyStats: { completedItems: number; totalItems: number; percent: number };
  readonly dailyPrayers: DailyPrayersSchedule;
  readonly duhaSchedule: DuhaSchedule;
  readonly qiyamSchedule: QiyamSchedule;
  readonly whiteDaysInfo: WhiteDaysInfo;
  readonly selectedCategory: CategorySelection;
  readonly openFavoritesOnCategory: boolean;
  readonly selectedChapterId: string | null;
  readonly onOpenCategory: (category: CategorySelection, favoritesFirst?: boolean) => void;
  readonly onOpenChapter: (chapterId: string) => void;
  readonly onGoBack: () => void;
  readonly onIncrementDhikr: (itemId: string) => void;
  readonly onResetDhikr: (itemId: string) => void;
  readonly onResetChapter: (chapterId: string) => void;
  readonly onToggleFavoriteChapter: (chapterId: string) => void;
  readonly onToggleFeedbackMuted: () => void;
  readonly onOpenPrayerTab: () => void;
  readonly onNotify: (message: string) => void;
}

function getCategoryIcon(iconName: HisnCategory['iconName']) {
  switch (iconName) {
    case 'sun_moon':
      return SunMoon;
    case 'home':
      return Home;
    case 'utensils':
      return Utensils;
    case 'heart_handshake':
      return HeartHandshake;
    case 'compass':
      return Compass;
    case 'book_open':
      return BookOpen;
    case 'sparkles':
      return Sparkles;
    case 'landmark':
      return Landmark;
    case 'users':
      return Users;
    case 'cloud_rain':
      return CloudRain;
    case 'stethoscope':
      return Stethoscope;
  }
}

export const HisnHomeView = memo(function HisnHomeView({
  now,
  counts,
  favoriteChapterIds,
  fontScalePercent,
  useArabicDigits,
  hapticsEnabled,
  feedbackMuted,
  autoScrollNext,
  overallDailyStats,
  dailyPrayers,
  duhaSchedule,
  qiyamSchedule,
  whiteDaysInfo,
  selectedCategory,
  openFavoritesOnCategory,
  selectedChapterId,
  onOpenCategory,
  onOpenChapter,
  onGoBack,
  onIncrementDhikr,
  onResetDhikr,
  onResetChapter,
  onToggleFavoriteChapter,
  onToggleFeedbackMuted,
  onOpenPrayerTab,
  onNotify,
}: Readonly<HisnHomeViewProps>) {
  const [homeQuery, setHomeQuery] = useState('');
  const [previewPhase, setPreviewPhase] = useState<TimeOfDayPhaseId | null>(null);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);
  const libyaParts = getLibyaDateParts(now);
  const dateKey = libyaParts.dateKey;
  const minuteKey = `${dateKey}-${libyaParts.hour}-${libyaParts.minute}`;

  const dates = useMemo(() => formatLibyaDates(now), [dateKey]);
  const livePhase = useMemo(
    () => getLibyaTimeOfDayPhase(dailyPrayers, now),
    [dailyPrayers, minuteKey, now]
  );
  const activePhase = previewPhase ? getTimeOfDayPhaseInfo(previewPhase) : livePhase;

  const favoriteSet = useMemo(() => new Set(favoriteChapterIds), [favoriteChapterIds]);

  const cycleAtmospherePreview = () => {
    const order = TIME_OF_DAY_PHASES.map((p) => p.id);
    if (previewPhase === null) {
      const currentIdx = order.indexOf(livePhase.id);
      const nextId = order[(currentIdx + 1) % order.length];
      const nextInfo = getTimeOfDayPhaseInfo(nextId);
      setPreviewPhase(nextId);
      onNotify(`معاينة أجواء ${nextInfo.labelAr} (${nextInfo.ambientCaptionAr})`);
      return;
    }
    const idx = order.indexOf(previewPhase);
    const nextIdx = (idx + 1) % order.length;
    const nextId = order[nextIdx];
    if (nextId === livePhase.id) {
      setPreviewPhase(null);
      onNotify(`العودة للوقت الفعلي في ${dailyPrayers.city.name} (${livePhase.ambientCaptionAr})`);
    } else {
      const nextInfo = getTimeOfDayPhaseInfo(nextId);
      setPreviewPhase(nextId);
      onNotify(`معاينة أجواء ${nextInfo.labelAr} (${nextInfo.ambientCaptionAr})`);
    }
  };

  const homeSearchResults = useMemo(() => {
    const tokens = tokenizeArabicQuery(homeQuery);
    if (tokens.length === 0) return [];
    return ALL_HISN_CHAPTERS.filter((chapter) => {
      const indexed = HISN_CHAPTER_SEARCH_INDEX[chapter.id];
      return indexed ? matchesArabicTokens(indexed.normalizedFullText, tokens) : false;
    });
  }, [homeQuery]);

  const activeChapter = selectedChapterId ? HISN_CHAPTER_BY_ID[selectedChapterId] : null;

  // --- LEVEL 3: SINGLE-DHIKR READER VIEW (WITH COMPLETION CELEBRATION) ---
  if (activeChapter) {
    const parentCategoryTitle =
      HISN_CATEGORY_BY_ID[activeChapter.categoryId]?.title ?? 'أذكار الأوابين';
    return (
      <DhikrReaderView
        chapter={activeChapter}
        categoryTitle={parentCategoryTitle}
        counts={counts}
        isFavorite={favoriteSet.has(activeChapter.id)}
        fontScalePercent={fontScalePercent}
        useArabicDigits={useArabicDigits}
        hapticsEnabled={hapticsEnabled}
        feedbackMuted={feedbackMuted}
        autoScrollNext={autoScrollNext}
        onBack={onGoBack}
        onIncrementDhikr={onIncrementDhikr}
        onResetDhikr={onResetDhikr}
        onResetChapter={onResetChapter}
        onToggleFavorite={onToggleFavoriteChapter}
        onToggleFeedbackMuted={onToggleFeedbackMuted}
        onNotify={onNotify}
      />
    );
  }

  // --- LEVEL 2: CATEGORY CHAPTERS LIST VIEW ---
  if (selectedCategory) {
    const categoryTitle =
      selectedCategory === 'all'
        ? 'جميع أذكار الأوابين'
        : HISN_CATEGORY_BY_ID[selectedCategory]?.title ?? 'الأذكار';
    const categoryChapters =
      selectedCategory === 'all'
        ? ALL_HISN_CHAPTERS
        : HISN_CATEGORY_BY_ID[selectedCategory]?.chapters ?? [];

    return (
      <CategoryListView
        categoryTitle={categoryTitle}
        isAllCategory={selectedCategory === 'all'}
        chapters={categoryChapters}
        counts={counts}
        favoriteSet={favoriteSet}
        useArabicDigits={useArabicDigits}
        initialFavoritesOnly={openFavoritesOnCategory}
        onBack={onGoBack}
        onOpenChapter={onOpenChapter}
        onToggleFavoriteChapter={onToggleFavoriteChapter}
        onNotify={onNotify}
      />
    );
  }

  // --- LEVEL 1: MAIN HISN AL-MUSLIM HOME SCREEN ---
  const dailyFraction =
    overallDailyStats.totalItems > 0
      ? overallDailyStats.completedItems / overallDailyStats.totalItems
      : 0;

  return (
    <div className="relative isolate space-y-6">
      {/* Subtle CSS-Only Time-of-Day Ambient Page Background Wash */}
      <PageTimeBackdrop phase={activePhase.id} />

      {/* Curved Primary Theme Header with Overlapping Elevated Search Bar */}
      <header className="relative z-10 rounded-b-[2rem] theme-bg text-white px-5 pt-safe-header pb-10 shadow-md">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-b-[2rem]">
          <HeaderSkyAtmosphere phase={activePhase.id} />
          <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full text-white" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto">
          {/* Top Title, Hijri Date & Circular Daily Progress Ring */}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <h1 className="font-sacred text-3xl sm:text-4xl font-bold tracking-tight">
                أذكار الأوابين
              </h1>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-sm text-white/85 tabular-nums">
                <span>{d(dates.hijri || dates.gregorian)}</span>
                <span aria-hidden="true">·</span>
                <span>{dailyPrayers.city.name}</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={cycleAtmospherePreview}
                  title="اضغط لمعاينة أجواء أوقات اليوم"
                  className="inline-flex items-center gap-1 py-2.5 -my-2.5 px-1.5 -mx-1.5 rounded-lg text-amber-100/95 hover:text-white underline decoration-white/30 underline-offset-4 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <span>{activePhase.ambientCaptionAr}</span>
                  {previewPhase && (
                    <span className="text-[11px] text-white/75">(معاينة)</span>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <ProgressRing
                progress={dailyFraction}
                size={68}
                strokeWidth={5.5}
                trackClassName="text-white/20"
                gradientColors={['#FDE68A', '#FFFFFF']}
                showOrnament
              >
                <div className="text-center leading-none">
                  <span className="text-sm font-bold tabular-nums text-white">
                    {d(overallDailyStats.percent)}%
                  </span>
                  <span className="block text-[9px] text-white/80 mt-0.5">اليوم</span>
                </div>
              </ProgressRing>
            </div>
          </div>

          {/* Frosted Next-Prayer Strip */}
          <button
            type="button"
            onClick={onOpenPrayerTab}
            className="mt-4 w-full rounded-xl bg-white/15 hover:bg-white/22 border border-white/20 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-3 text-right transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-amber-200 animate-pulse shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-white truncate">
                الصلاة القادمة: {dailyPrayers.nextPrayer.name} ·{' '}
                {d(dailyPrayers.nextPrayer.time12h)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 text-white">
              <Clock className="w-4 h-4 text-amber-200 shrink-0" />
              <span
                className="text-sm sm:text-base font-bold tabular-nums tracking-wide"
                dir="ltr"
              >
                {d(dailyPrayers.countdownHHMMSS)}
              </span>
            </div>
          </button>

          {/* Elevated Overlapping Instant Search Bar */}
          <div className="relative z-20 -mb-16 mt-4">
            <div className="flex items-center rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-md px-3.5 py-1 focus-within:border-slate-400 dark:focus-within:border-slate-600 transition-colors">
              <Search className="w-4 h-4 text-slate-400 ml-2.5 shrink-0 pointer-events-none" />
              <input
                type="search"
                value={homeQuery}
                onChange={(e) => setHomeQuery(e.target.value)}
                placeholder="البحث في أذكار الأوابين..."
                className="w-full min-h-[42px] bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm focus:outline-none"
              />
              {homeQuery && (
                <button
                  type="button"
                  onClick={() => setHomeQuery('')}
                  aria-label="مسح البحث"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Live Search Results Mode */}
        {homeQuery.trim() ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>نتائج البحث ({d(homeSearchResults.length)})</span>
              <button
                type="button"
                onClick={() => setHomeQuery('')}
                className="theme-text font-bold"
              >
                إغلاق البحث
              </button>
            </div>

            {homeSearchResults.length === 0 ? (
              <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد أذكار مطابقة لعبارة البحث.
              </div>
            ) : (
              <div className="space-y-2.5">
                {homeSearchResults.map((chapter) => {
                  const isFav = favoriteSet.has(chapter.id);
                  return (
                    <div
                      key={chapter.id}
                      className="flex items-center gap-2 rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenChapter(chapter.id)}
                        className="flex-1 min-h-[60px] px-4 py-3 text-right min-w-0"
                      >
                        <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                          {chapter.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {HISN_CATEGORY_BY_ID[chapter.categoryId]?.title} ·{' '}
                          {formatArabicCount(
                            chapter.items.length,
                            'ذكر',
                            'ذكران',
                            'أذكار',
                            'ذكراً',
                            useArabicDigits
                          )}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteChapter(chapter.id)}
                        aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                        className="min-h-[44px] min-w-[44px] ml-2 flex items-center justify-center rounded-xl"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Quick Daily Access Horizontal Carousel */}
            <section aria-label="الوصول السريع">
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
                <button
                  type="button"
                  onClick={() => onOpenChapter('dn-2-morning')}
                  className="shrink-0 min-h-[40px] flex items-center gap-2 bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 rounded-full px-4 py-2 shadow-2xs active:scale-95 transition-transform"
                >
                  <Sun className="w-[17px] h-[17px] theme-text shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    أذكار الصباح
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenChapter('dn-3-evening')}
                  className="shrink-0 min-h-[40px] flex items-center gap-2 bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 rounded-full px-4 py-2 shadow-2xs active:scale-95 transition-transform"
                >
                  <MoonStar className="w-[17px] h-[17px] theme-text shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    أذكار المساء
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenChapter('dn-4-sleep')}
                  className="shrink-0 min-h-[40px] flex items-center gap-2 bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 rounded-full px-4 py-2 shadow-2xs active:scale-95 transition-transform"
                >
                  <Moon className="w-[17px] h-[17px] theme-text shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    أذكار النوم
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenChapter('wp-16-after-salam')}
                  className="shrink-0 min-h-[40px] flex items-center gap-2 bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 rounded-full px-4 py-2 shadow-2xs active:scale-95 transition-transform"
                >
                  <BookOpen className="w-[17px] h-[17px] theme-text shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    بعد الصلاة
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenCategory('all', true)}
                  className="shrink-0 min-h-[40px] flex items-center gap-2 bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 rounded-full px-4 py-2 shadow-2xs active:scale-95 transition-transform"
                >
                  <Heart className="w-[17px] h-[17px] fill-rose-500 text-rose-500 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    المفضلة
                  </span>
                </button>
              </div>
            </section>

            {/* 2-Column Categories Grid: Featured Full-Width "جميع الأذكار" + 11 Thematic Categories */}
            <section aria-labelledby="hisn-categories-title" className="space-y-3.5">
              <div className="flex items-baseline justify-between gap-4">
                <h2
                  id="hisn-categories-title"
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                >
                  أقسام الأذكار ·{' '}
                  {formatArabicCount(
                    ALL_HISN_CHAPTERS.length,
                    'باب',
                    'بابان',
                    'أبواب',
                    'باباً',
                    useArabicDigits
                  )}
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenCategory('all', false)}
                  className="text-xs font-bold theme-text hover:underline"
                >
                  عرض الكل
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {/* Featured Full-Width All Adhkar Card */}
                <button
                  type="button"
                  onClick={() => onOpenCategory('all', false)}
                  className="col-span-2 md:col-span-3 lg:col-span-4 rounded-2xl theme-bg text-white p-4 sm:p-5 text-right shadow-sm hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white/16 flex items-center justify-center shrink-0">
                      <BookMarked className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold leading-snug">
                        جميع الأذكار
                      </h3>
                      <p className="text-xs text-white/80 mt-0.5 tabular-nums">
                        {formatArabicCount(
                          ALL_HISN_CHAPTERS.length,
                          'باب',
                          'بابان',
                          'أبواب',
                          'باباً',
                          useArabicDigits
                        )}{' '}
                        · المفضلة {d(favoriteChapterIds.length)}
                      </p>
                    </div>
                  </div>
                  <ChevronLeft className="w-5 h-5 text-white/80 shrink-0" />
                </button>

                {/* 11 Thematic Categories */}
                {HISN_CATEGORIES.map((category) => {
                  const Icon = getCategoryIcon(category.iconName);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => onOpenCategory(category.id, false)}
                      className="group rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-4 text-right shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between min-h-[120px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold tabular-nums text-slate-400 dark:text-slate-500">
                          {d(category.chapters.length)}
                        </span>
                      </div>
                      <div className="mt-3.5">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {category.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatArabicCount(
                            category.chapters.length,
                            'باب',
                            'بابان',
                            'أبواب',
                            'باباً',
                            useArabicDigits
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Libya Duha Timer, Qiyam al-Layl & White Days Quick Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={onOpenPrayerTab}
                className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 text-right shadow-2xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-100/90 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Sun className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {duhaSchedule.isCurrentlyDuha
                        ? 'وقت صلاة الضحى الآن'
                        : 'مؤقت صلاة الضحى'}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 text-right">
                      <span dir="ltr" className="inline-block">
                        {d(duhaSchedule.countdownHHMMSS)}
                      </span>
                    </p>
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={onOpenPrayerTab}
                className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 text-right shadow-2xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
                    <MoonStar className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      قيام الليل (الثلث الأخير)
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 truncate">
                      {d(qiyamSchedule.lastThirdLabel)} · {qiyamSchedule.city.name}
                    </p>
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={onOpenPrayerTab}
                className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 text-right shadow-2xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      الأيام البيض ({whiteDaysInfo.monthNameAr})
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {d(whiteDaysInfo.headline)}
                    </p>
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
});
