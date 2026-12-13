import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Heart, Search, SearchX, X } from 'lucide-react';
import {
  HISN_CATEGORY_BY_ID,
  HISN_CHAPTER_SEARCH_INDEX,
  HisnChapter,
} from '../data/azkarData';
import {
  formatArabicCount,
  formatDigits,
  matchesArabicTokens,
  tokenizeArabicQuery,
} from '../utils/themeAndDigits';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';

export interface CategoryListViewProps {
  readonly categoryTitle: string;
  readonly isAllCategory: boolean;
  readonly chapters: readonly HisnChapter[];
  readonly counts: Record<string, number>;
  readonly favoriteSet: ReadonlySet<string>;
  readonly useArabicDigits: boolean;
  readonly initialFavoritesOnly?: boolean;
  readonly onBack: () => void;
  readonly onOpenChapter: (chapterId: string) => void;
  readonly onToggleFavoriteChapter: (chapterId: string) => void;
  readonly onNotify: (message: string) => void;
}

export const CategoryListView = memo(function CategoryListView({
  categoryTitle,
  isAllCategory,
  chapters,
  counts,
  favoriteSet,
  useArabicDigits,
  initialFavoritesOnly = false,
  onBack,
  onOpenChapter,
  onToggleFavoriteChapter,
  onNotify,
}: Readonly<CategoryListViewProps>) {
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(initialFavoritesOnly);

  useEffect(() => {
    setFavoritesOnly(initialFavoritesOnly);
    setQuery('');
  }, [categoryTitle, initialFavoritesOnly]);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);

  const filteredChapters = useMemo(() => {
    const base = favoritesOnly
      ? chapters.filter((ch) => favoriteSet.has(ch.id))
      : chapters;
    const tokens = tokenizeArabicQuery(query);
    if (tokens.length === 0) return base;
    return base.filter((ch) => {
      const indexed = HISN_CHAPTER_SEARCH_INDEX[ch.id];
      return indexed ? matchesArabicTokens(indexed.normalizedFullText, tokens) : false;
    });
  }, [chapters, favoritesOnly, favoriteSet, query]);

  const isChapterCompleted = (chapter: HisnChapter) =>
    chapter.items.length > 0 &&
    chapter.items.every((item) => (counts[item.id] ?? 0) >= item.count);

  return (
    <div className="space-y-5">
      {/* Curved Header with Search & Favorites Filter */}
      <header className="relative overflow-hidden rounded-b-[2rem] theme-header-gradient text-white px-5 pt-safe-compact pb-6 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-white" />

        <div className="relative z-10 max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="العودة للأقسام"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs transition-colors shrink-0"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold truncate">
                  {categoryTitle}
                </h1>
                <p className="text-xs text-white/80 tabular-nums">
                  {formatArabicCount(
                    chapters.length,
                    'باب',
                    'بابان',
                    'أبواب',
                    'باباً',
                    useArabicDigits
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFavoritesOnly((prev) => !prev)}
              aria-pressed={favoritesOnly}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                favoritesOnly
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'bg-white/15 hover:bg-white/25 border border-white/20 text-white'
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث داخل هذا التصنيف..."
              className="w-full min-h-[44px] pr-10 pl-10 rounded-xl bg-white/15 placeholder:text-white/75 text-white text-sm border border-white/20 focus:outline-none focus:bg-white/22"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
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
        {filteredChapters.length === 0 ? (
          <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl theme-bg-soft theme-text flex items-center justify-center mx-auto">
              <SearchX className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-slate-800 dark:text-slate-100">
              {favoritesOnly
                ? 'لا توجد أذكار محفوظة في المفضلة ضمن هذا التصنيف'
                : 'لا توجد أبواب مطابقة'}
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {favoritesOnly
                ? 'اضغط على أيقونة القلب بجانب أي ذكر لحفظه في المفضلة.'
                : 'جرّب البحث بكلمة أخرى أو إظهار جميع الأبواب.'}
            </p>
            {favoritesOnly && (
              <button
                type="button"
                onClick={() => setFavoritesOnly(false)}
                className="mt-1 min-h-[42px] px-4 rounded-xl theme-bg text-white text-xs font-bold"
              >
                عرض جميع الأبواب
              </button>
            )}
          </div>
        ) : (
          filteredChapters.map((chapter, index) => {
            const isFav = favoriteSet.has(chapter.id);
            const done = isChapterCompleted(chapter);
            return (
              <div
                key={chapter.id}
                className="flex items-center gap-2 rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onOpenChapter(chapter.id)}
                  className="flex-1 min-h-[64px] px-4 py-3.5 text-right flex items-center gap-3.5 min-w-0 active:bg-slate-50 dark:active:bg-slate-800/40 transition-colors"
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
                      {formatArabicCount(
                        chapter.items.length,
                        'ذكر',
                        'ذكران',
                        'أذكار',
                        'ذكراً',
                        useArabicDigits
                      )}
                      {isAllCategory &&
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
});
