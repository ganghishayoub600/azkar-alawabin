import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Clock,
  CloudRain,
  Compass,
  Copy,
  Heart,
  HeartHandshake,
  Home,
  Landmark,
  MoonStar,
  RotateCcw,
  Search,
  Share2,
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
  HisnChapter,
  HisnDhikrItem,
} from '../data/azkarData';
import { triggerHaptic } from '../hooks/useAdhkarStore';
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
  formatDigits,
  matchesArabicTokens,
  tokenizeArabicQuery,
} from '../utils/themeAndDigits';
import { ConfirmDialog } from './ConfirmDialog';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';
import { ProgressRing } from './ProgressRing';
import { HeaderSkyAtmosphere, PageTimeBackdrop } from './TimeOfDayBackdrop';

interface HisnHomeViewProps {
  now: Date;
  counts: Record<string, number>;
  favoriteChapterIds: string[];
  fontScalePercent: number;
  useArabicDigits: boolean;
  hapticsEnabled: boolean;
  autoScrollNext: boolean;
  overallDailyStats: { completedItems: number; totalItems: number; percent: number };
  dailyPrayers: DailyPrayersSchedule;
  duhaSchedule: DuhaSchedule;
  qiyamSchedule: QiyamSchedule;
  whiteDaysInfo: WhiteDaysInfo;
  onIncrementDhikr: (itemId: string) => void;
  onResetDhikr: (itemId: string) => void;
  onResetChapter: (chapterId: string) => void;
  onToggleFavoriteChapter: (chapterId: string) => void;
  externalChapterId?: string | null;
  onClearExternalChapter?: () => void;
  onOpenPrayerTab: () => void;
  onNotify: (message: string) => void;
}

type CategorySelection = HisnCategoryId | 'all' | null;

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
  autoScrollNext,
  overallDailyStats,
  dailyPrayers,
  duhaSchedule,
  qiyamSchedule,
  whiteDaysInfo,
  onIncrementDhikr,
  onResetDhikr,
  onResetChapter,
  onToggleFavoriteChapter,
  externalChapterId,
  onClearExternalChapter,
  onOpenPrayerTab,
  onNotify,
}: HisnHomeViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategorySelection>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [homeQuery, setHomeQuery] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [previewPhase, setPreviewPhase] = useState<TimeOfDayPhaseId | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const copiedTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!externalChapterId) return;
    const targetChapter = HISN_CHAPTER_BY_ID[externalChapterId];
    if (targetChapter) {
      setSelectedCategory(targetChapter.categoryId);
      setSelectedChapterId(targetChapter.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    onClearExternalChapter?.();
  }, [externalChapterId, onClearExternalChapter]);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);
  const libyaParts = getLibyaDateParts(now);
  const dateKey = libyaParts.dateKey;
  const minuteKey = `${dateKey}-${libyaParts.hour}-${libyaParts.minute}`;

  const dates = useMemo(() => formatLibyaDates(now), [dateKey]);
  const livePhase = useMemo(
    () => getLibyaTimeOfDayPhase(dailyPrayers, now),
    [dailyPrayers.city.id, minuteKey]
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

  const isChapterCompleted = (chapter: HisnChapter) =>
    chapter.items.length > 0 &&
    chapter.items.every((item) => (counts[item.id] ?? 0) >= item.count);

  const homeSearchResults = useMemo(() => {
    const tokens = tokenizeArabicQuery(homeQuery);
    if (tokens.length === 0) return [];
    return ALL_HISN_CHAPTERS.filter((chapter) => {
      const indexed = HISN_CHAPTER_SEARCH_INDEX[chapter.id];
      return indexed ? matchesArabicTokens(indexed.normalizedFullText, tokens) : false;
    });
  }, [homeQuery]);

  const activeCategoryChapters = useMemo(() => {
    if (!selectedCategory) return [];
    const base =
      selectedCategory === 'all'
        ? ALL_HISN_CHAPTERS
        : HISN_CATEGORY_BY_ID[selectedCategory]?.chapters ?? [];
    const favFiltered = favoritesOnly ? base.filter((ch) => favoriteSet.has(ch.id)) : base;
    const tokens = tokenizeArabicQuery(categoryQuery);
    if (tokens.length === 0) return favFiltered;
    return favFiltered.filter((ch) => {
      const indexed = HISN_CHAPTER_SEARCH_INDEX[ch.id];
      return indexed ? matchesArabicTokens(indexed.normalizedFullText, tokens) : false;
    });
  }, [selectedCategory, favoritesOnly, favoriteSet, categoryQuery]);

  const activeChapter = selectedChapterId ? HISN_CHAPTER_BY_ID[selectedChapterId] : null;

  const openCategory = (cat: CategorySelection) => {
    setSelectedCategory(cat);
    setSelectedChapterId(null);
    setCategoryQuery('');
    setFavoritesOnly(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openChapter = (chapterId: string) => {
    setSelectedChapterId(chapterId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyItem = async (chapterTitle: string, item: HisnDhikrItem) => {
    const formatted = `${chapterTitle}\n\n${item.text}\n\n— ${item.source}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(formatted);
      } else {
        const ta = document.createElement('textarea');
        ta.value = formatted;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedId(item.id);
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
      onNotify('تم نسخ الذكر إلى الحافظة');
    } catch {
      onNotify('تعذر النسخ التلقائي');
    }
  };

  const handleShareItem = async (chapterTitle: string, item: HisnDhikrItem) => {
    const text = `${chapterTitle}\n\n${item.text}\n\n— ${item.source}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: chapterTitle, text });
        return;
      } catch {
        // User cancelled or blocked — fall back to copy
      }
    }
    await handleCopyItem(chapterTitle, item);
  };

  // --- LEVEL 3: CHAPTER / DHIKR READER VIEW ---
  if (activeChapter) {
    const isFav = favoriteSet.has(activeChapter.id);
    const completedItemsCount = activeChapter.items.filter(
      (item) => (counts[item.id] ?? 0) >= item.count
    ).length;
    const chapterPercent = Math.round(
      (completedItemsCount / Math.max(1, activeChapter.items.length)) * 100
    );
    const parentCategory = HISN_CATEGORY_BY_ID[activeChapter.categoryId];

    const handleTapItem = (item: HisnDhikrItem) => {
      const current = counts[item.id] ?? 0;
      if (current >= item.count) return;
      setFlashId(item.id);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setFlashId(null), 150);

      const willComplete = current + 1 === item.count;
      triggerHaptic(willComplete ? [22, 45, 32] : 16, hapticsEnabled);
      onIncrementDhikr(item.id);

      if (willComplete) {
        const currentIdx = activeChapter.items.findIndex((i) => i.id === item.id);
        const nextItem =
          activeChapter.items
            .slice(currentIdx + 1)
            .find((candidate) => (counts[candidate.id] ?? 0) < candidate.count) ??
          activeChapter.items.find(
            (candidate) =>
              candidate.id !== item.id && (counts[candidate.id] ?? 0) < candidate.count
          );

        if (!nextItem) {
          onNotify(`تقبّل الله، أتممت ${activeChapter.title}`);
        } else if (autoScrollNext) {
          if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
          scrollTimerRef.current = window.setTimeout(() => {
            itemRefs.current[nextItem.id]?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }, 260);
        }
      }
    };

    const sacredFontSizePx = Math.round(23 * (fontScalePercent / 100));

    return (
      <div className="space-y-5">
        {/* Curved Theme Reader Header */}
        <header className="relative overflow-hidden rounded-b-3xl theme-bg text-white px-5 pt-safe-compact pb-6 shadow-sm">
          <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-white" />
          <div className="relative z-10 max-w-4xl mx-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedChapterId(null)}
                  aria-label="العودة"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-2xl bg-white/12 hover:bg-white/20 transition-colors shrink-0"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <p className="text-xs text-white/80">
                    {parentCategory?.title ?? 'أذكار الأوابين'}
                  </p>
                  <h1 className="text-lg sm:text-xl font-bold leading-snug">
                    {activeChapter.title}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onToggleFavoriteChapter(activeChapter.id);
                    onNotify(isFav ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة');
                  }}
                  aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-white/12 hover:bg-white/20 transition-colors"
                >
                  <Heart
                    className={`w-5 h-5 ${isFav ? 'fill-rose-300 text-rose-300' : 'text-white'}`}
                  />
                </button>

                {completedItemsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetOpen(true)}
                    aria-label="إعادة عدادات هذا الباب"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-white/12 hover:bg-white/20 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-white/85 tabular-nums">
                <span>
                  أنجزت {d(completedItemsCount)} من {d(activeChapter.items.length)}
                </span>
                <span className="font-bold">{d(chapterPercent)}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${chapterPercent}%` }}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Dhikr Cards List */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-4">
          {activeChapter.items.map((item, idx) => {
            const currentCount = counts[item.id] ?? 0;
            const remaining = Math.max(0, item.count - currentCount);
            const completed = remaining === 0;
            const progress = item.count > 0 ? currentCount / item.count : 1;

            return (
              <article
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                className={`relative overflow-hidden rounded-2xl border shadow-xs transition-all duration-200 ${
                  completed
                    ? 'bg-emerald-50/85 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                    : 'bg-white dark:bg-[#161D24] border-slate-200/80 dark:border-slate-800'
                } ${flashId === item.id ? 'scale-[0.99]' : 'scale-100'}`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleTapItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleTapItem(item);
                    }
                  }}
                  aria-label={
                    completed
                      ? 'ذكر مكتمل'
                      : `المتبقي ${remaining} من ${item.count}، انقر للعدّ`
                  }
                  className={`p-5 sm:p-6 text-right select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                    completed ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-3.5 text-xs tabular-nums">
                    <span className="font-bold theme-text">
                      الذكر {d(idx + 1)} من {d(activeChapter.items.length)}
                    </span>
                    {completed ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>مكتمل</span>
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        التكرار: {d(item.count)}
                      </span>
                    )}
                  </div>

                  {/* Sacred Text in active sacred font (Amiri / Scheherazade New) with custom size & line-height */}
                  <p
                    className={`sacred-reading-text transition-colors ${
                      completed
                        ? 'text-emerald-950/80 dark:text-emerald-100/80'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                    style={{ fontSize: `${sacredFontSizePx}px` }}
                  >
                    {item.text}
                  </p>

                  {/* Virtue & Source */}
                  <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    {item.virtue && (
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.virtue}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {d(item.source)}
                    </p>
                  </div>

                  {/* Interactive Counter + Copy / Share / Reset Row */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProgressRing
                        progress={progress}
                        size={52}
                        strokeWidth={4.5}
                        trackClassName="text-slate-200 dark:text-slate-700"
                        indicatorClassName={
                          completed
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'theme-text'
                        }
                      >
                        {completed ? (
                          <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                        ) : (
                          <span className="text-base font-bold tabular-nums theme-text">
                            {d(remaining)}
                          </span>
                        )}
                      </ProgressRing>

                      <div>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                          {completed ? 'أحسنت، اكتمل التكرار' : 'انقر على البطاقة للعدّ'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {d(currentCount)} / {d(item.count)}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {currentCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onResetDhikr(item.id)}
                          aria-label="إعادة العداد"
                          title="إعادة العداد"
                          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyItem(activeChapter.title, item)}
                        aria-label="نسخ الذكر"
                        title="نسخ"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareItem(activeChapter.title, item)}
                        aria-label="مشاركة الذكر"
                        title="مشاركة"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Slim Progress Bar */}
                <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      completed ? 'bg-emerald-500' : 'theme-bg'
                    }`}
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
              </article>
            );
          })}
        </div>

        <ConfirmDialog
          open={confirmResetOpen}
          title="إعادة تصفير هذا الباب"
          description="هل تريد إعادة جميع عدادات هذا الباب إلى الصفر؟"
          confirmLabel="نعم، إعادة التصفير"
          destructive
          onConfirm={() => {
            onResetChapter(activeChapter.id);
            setConfirmResetOpen(false);
            onNotify('تم تصفير عدادات الباب');
          }}
          onCancel={() => setConfirmResetOpen(false)}
        />
      </div>
    );
  }

  // --- LEVEL 2: CATEGORY CHAPTERS LIST VIEW ---
  if (selectedCategory) {
    const categoryTitle =
      selectedCategory === 'all'
        ? 'جميع أذكار الأوابين'
        : HISN_CATEGORY_BY_ID[selectedCategory]?.title ?? 'الأذكار';
    const totalCountInCat =
      selectedCategory === 'all'
        ? ALL_HISN_CHAPTERS.length
        : HISN_CATEGORY_BY_ID[selectedCategory]?.chapters.length ?? 0;

    return (
      <div className="space-y-5">
        {/* Curved Header with Search & Favorites Filter */}
        <header className="relative overflow-hidden rounded-b-3xl theme-bg text-white px-5 pt-safe-compact pb-6 shadow-sm">
          <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-white" />
          <div className="relative z-10 max-w-4xl mx-auto space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  aria-label="العودة للأقسام"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-2xl bg-white/12 hover:bg-white/20 transition-colors shrink-0"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-bold truncate">{categoryTitle}</h1>
                  <p className="text-xs text-white/80 tabular-nums">
                    {d(totalCountInCat)} باباً وذكراً
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                aria-pressed={favoritesOnly}
                className={`min-h-[42px] px-3.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  favoritesOnly
                    ? 'bg-white text-rose-600'
                    : 'bg-white/14 hover:bg-white/22 text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${favoritesOnly ? 'fill-current' : ''}`} />
                <span>المفضلة</span>
              </button>
            </div>

            {/* Category Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-white/75 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={categoryQuery}
                onChange={(e) => setCategoryQuery(e.target.value)}
                placeholder="ابحث داخل هذا التصنيف..."
                className="w-full min-h-[44px] pr-10 pl-10 rounded-2xl bg-white/16 placeholder:text-white/75 text-white text-sm border border-white/20 focus:outline-none focus:bg-white/22"
              />
              {categoryQuery && (
                <button
                  type="button"
                  onClick={() => setCategoryQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-white/80 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Chapters List */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-2.5">
          {activeCategoryChapters.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-2">
              <p className="text-base font-bold text-slate-800 dark:text-slate-100">
                {favoritesOnly
                  ? 'لا توجد أذكار محفوظة في المفضلة ضمن هذا التصنيف'
                  : 'لم يتم العثور على نتائج مطابقة'}
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {favoritesOnly
                  ? 'اضغط على أيقونة القلب بجانب أي ذكر لحفظه في المفضلة.'
                  : 'جرّب كلمات بحث أخرى أو امسح مربع البحث.'}
              </p>
              {favoritesOnly && (
                <button
                  type="button"
                  onClick={() => setFavoritesOnly(false)}
                  className="mt-2 min-h-[42px] px-4 rounded-xl theme-bg text-white text-xs font-bold"
                >
                  عرض جميع الأبواب
                </button>
              )}
            </div>
          ) : (
            activeCategoryChapters.map((chapter, index) => {
              const isFav = favoriteSet.has(chapter.id);
              const done = isChapterCompleted(chapter);
              return (
                <div
                  key={chapter.id}
                  className="flex items-center gap-2 rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => openChapter(chapter.id)}
                    className="flex-1 min-h-[64px] px-4 py-3.5 text-right flex items-center gap-3.5 min-w-0"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                        done
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : 'theme-bg-soft theme-text'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4 stroke-[2.5]" /> : d(index + 1)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {chapter.title}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {d(chapter.items.length)}{' '}
                        {chapter.items.length === 1 ? 'ذكر' : 'أذكار'}
                        {selectedCategory === 'all' &&
                          ` · ${HISN_CATEGORY_BY_ID[chapter.categoryId]?.title}`}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleFavoriteChapter(chapter.id);
                      onNotify(isFav ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة');
                    }}
                    aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                    className="min-h-[48px] min-w-[48px] ml-1.5 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                  >
                    <Heart
                      className={`w-5 h-5 transition-colors ${
                        isFav
                          ? 'fill-rose-500 text-rose-500'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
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

      {/* Curved Primary Theme Header with CSS-Only Time-of-Day Sky & Mosque Silhouette */}
      <header className="relative z-10 overflow-hidden rounded-b-3xl theme-bg text-white px-5 pt-safe-header pb-7 shadow-md">
        <HeaderSkyAtmosphere phase={activePhase.id} />
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full text-white" />

        <div className="relative z-10 max-w-4xl mx-auto space-y-5">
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

          {/* Mini Next Prayer Card (Live Libya Time) */}
          <button
            type="button"
            onClick={onOpenPrayerTab}
            className="w-full rounded-2xl bg-white/14 hover:bg-white/20 border border-white/18 backdrop-blur-xs px-4 py-3 flex items-center justify-between gap-4 text-right transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-white/80">الصلاة القادمة</p>
                <p className="text-sm sm:text-base font-bold text-white truncate">
                  {dailyPrayers.nextPrayer.name} · {d(dailyPrayers.nextPrayer.time12h)}
                </p>
              </div>
            </div>

            <div className="text-left shrink-0">
              <p className="text-[11px] text-white/75">متبقي</p>
              <p className="text-sm sm:text-base font-bold tabular-nums text-amber-200" dir="ltr">
                {d(dailyPrayers.countdownHHMMSS)}
              </p>
            </div>
          </button>

          {/* Instant Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={homeQuery}
              onChange={(e) => setHomeQuery(e.target.value)}
              placeholder="البحث في أذكار الأوابين..."
              className="w-full min-h-[48px] pr-11 pl-10 rounded-2xl bg-white dark:bg-[#161D24] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-white/60"
            />
            {homeQuery && (
              <button
                type="button"
                onClick={() => setHomeQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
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
              <div className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                لا توجد أذكار مطابقة لعبارة البحث.
              </div>
            ) : (
              <div className="space-y-2.5">
                {homeSearchResults.map((chapter) => {
                  const isFav = favoriteSet.has(chapter.id);
                  return (
                    <div
                      key={chapter.id}
                      className="flex items-center gap-2 rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 shadow-2xs"
                    >
                      <button
                        type="button"
                        onClick={() => openChapter(chapter.id)}
                        className="flex-1 min-h-[60px] px-4 py-3 text-right min-w-0"
                      >
                        <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                          {chapter.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {HISN_CATEGORY_BY_ID[chapter.categoryId]?.title} ·{' '}
                          {d(chapter.items.length)}{' '}
                          {chapter.items.length === 1 ? 'ذكر' : 'أذكار'}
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
            {/* 2-Column Categories Grid: "جميع الأذكار" + 11 Thematic Categories */}
            <section aria-labelledby="hisn-categories-title" className="space-y-3.5">
              <div className="flex items-baseline justify-between gap-4">
                <h2
                  id="hisn-categories-title"
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
                >
                  أقسام الأذكار
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {d(ALL_HISN_CHAPTERS.length)} باباً كاملاً
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {/* All Adhkar Card */}
                <button
                  type="button"
                  onClick={() => openCategory('all')}
                  className="group rounded-2xl theme-bg text-white p-4 sm:p-5 text-right shadow-xs hover:opacity-95 active:scale-[0.98] transition-all flex flex-col justify-between min-h-[126px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-white/18 flex items-center justify-center">
                      <BookMarked className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-xs font-bold tabular-nums text-white/90">
                      {d(ALL_HISN_CHAPTERS.length)}
                    </span>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm sm:text-base font-bold leading-snug">
                      جميع الأذكار
                    </h3>
                    <p className="text-[11px] text-white/80 mt-0.5 tabular-nums">
                      المفضلة: {d(favoriteChapterIds.length)}
                    </p>
                  </div>
                </button>

                {/* 11 Thematic Categories */}
                {HISN_CATEGORIES.map((category) => {
                  const Icon = getCategoryIcon(category.iconName);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => openCategory(category.id)}
                      className="group rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-4 sm:p-5 text-right shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between min-h-[126px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold tabular-nums text-slate-400 dark:text-slate-500">
                          {d(category.chapters.length)}
                        </span>
                      </div>
                      <div className="mt-4">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {category.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {d(category.chapters.length)} باباً
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Preserved Libya Duha Timer, Qiyam al-Layl & White Days Quick Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={onOpenPrayerTab}
                className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 p-4 text-right shadow-2xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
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
                className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 p-4 text-right shadow-2xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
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
                className="rounded-2xl bg-white dark:bg-[#161D24] border border-slate-200/80 dark:border-slate-800 p-4 text-right shadow-2xs flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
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
