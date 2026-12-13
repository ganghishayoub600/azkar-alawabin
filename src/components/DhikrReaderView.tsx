import { Share } from '@capacitor/share';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Heart,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HisnChapter, HisnDhikrItem } from '../data/azkarData';
import {
  classifyDhikrSharia,
  formatDhikrShareText,
} from '../data/shariaMetadata';
import { triggerHaptic } from '../hooks/useAdhkarStore';
import {
  playChapterCompleteChime,
  playDhikrCompleteChime,
  playTasbeehTapSound,
} from '../utils/alarmAudio';
import { formatDigits } from '../utils/themeAndDigits';
import { ConfirmDialog } from './ConfirmDialog';
import { DhikrCompletionView } from './DhikrCompletionView';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';
import { ProgressRing } from './ProgressRing';

export interface DhikrReaderViewProps {
  readonly chapter: HisnChapter;
  readonly categoryTitle: string;
  readonly counts: Record<string, number>;
  readonly isFavorite: boolean;
  readonly fontScalePercent: number;
  readonly useArabicDigits: boolean;
  readonly hapticsEnabled: boolean;
  readonly feedbackMuted: boolean;
  readonly autoScrollNext: boolean;
  readonly onBack: () => void;
  readonly onIncrementDhikr: (itemId: string) => void;
  readonly onResetDhikr: (itemId: string) => void;
  readonly onResetChapter: (chapterId: string) => void;
  readonly onToggleFavorite: (chapterId: string) => void;
  readonly onToggleFeedbackMuted: () => void;
  readonly onNotify: (message: string) => void;
}

export const DhikrReaderView = memo(function DhikrReaderView({
  chapter,
  categoryTitle,
  counts,
  isFavorite,
  fontScalePercent,
  useArabicDigits,
  hapticsEnabled,
  feedbackMuted,
  autoScrollNext,
  onBack,
  onIncrementDhikr,
  onResetDhikr,
  onResetChapter,
  onToggleFavorite,
  onToggleFeedbackMuted,
  onNotify,
}: Readonly<DhikrReaderViewProps>) {
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const firstIncomplete = chapter.items.findIndex(
      (item) => (counts[item.id] ?? 0) < item.count
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });
  const [showCompletion, setShowCompletion] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [flashTap, setFlashTap] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const latestCountsRef = useRef(counts);
  latestCountsRef.current = counts;
  const prevChapterIdRef = useRef(chapter.id);

  const copiedTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const clearActionTimers = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearActionTimers();
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, [clearActionTimers]);

  useEffect(() => {
    if (prevChapterIdRef.current === chapter.id) return;
    prevChapterIdRef.current = chapter.id;
    clearActionTimers();
    const firstIncomplete = chapter.items.findIndex(
      (item) => (latestCountsRef.current[item.id] ?? 0) < item.count
    );
    setCurrentIndex(firstIncomplete >= 0 ? firstIncomplete : 0);
    setShowCompletion(false);
    setIsTransitioning(false);
    setConfirmResetOpen(false);
  }, [chapter.id, chapter.items, clearActionTimers]);

  const totalItems = chapter.items.length;
  const safeIndex = totalItems > 0 ? Math.min(currentIndex, totalItems - 1) : 0;
  const activeItem = chapter.items[safeIndex];

  const transitionToIndex = useCallback(
    (targetIdx: number) => {
      if (targetIdx < 0 || targetIdx >= totalItems || targetIdx === safeIndex) return;
      clearActionTimers();
      setIsTransitioning(true);
      transitionTimerRef.current = window.setTimeout(() => {
        setCurrentIndex(targetIdx);
        setIsTransitioning(false);
      }, 140);
    },
    [clearActionTimers, safeIndex, totalItems]
  );

  useEffect(() => {
    if (showCompletion || confirmResetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        if (safeIndex < totalItems - 1) {
          e.preventDefault();
          transitionToIndex(safeIndex + 1);
        }
      } else if (e.key === 'ArrowRight') {
        if (safeIndex > 0) {
          e.preventDefault();
          transitionToIndex(safeIndex - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmResetOpen, safeIndex, showCompletion, totalItems, transitionToIndex]);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);

  const completedItemsCount = chapter.items.filter(
    (item) => (counts[item.id] ?? 0) >= item.count
  ).length;
  const anyProgress = chapter.items.some((item) => (counts[item.id] ?? 0) > 0);
  const allItemsCompleted = totalItems > 0 && completedItemsCount === totalItems;
  const chapterPercent = Math.round(
    (completedItemsCount / Math.max(1, totalItems)) * 100
  );

  const handleRestartChapter = useCallback(() => {
    clearActionTimers();
    onResetChapter(chapter.id);
    setCurrentIndex(0);
    setShowCompletion(false);
    setIsTransitioning(false);
  }, [chapter.id, clearActionTimers, onResetChapter]);

  if (showCompletion) {
    return (
      <DhikrCompletionView
        chapterTitle={chapter.title}
        totalItems={totalItems}
        useArabicDigits={useArabicDigits}
        onBackToAdhkar={onBack}
        onRestartChapter={handleRestartChapter}
      />
    );
  }

  if (!activeItem) return null;

  const currentCount = counts[activeItem.id] ?? 0;
  const remaining = Math.max(0, activeItem.count - currentCount);
  const itemCompleted = remaining === 0;
  const itemProgress = activeItem.count > 0 ? currentCount / activeItem.count : 1;
  const sacredFontSizePx = Math.round(23 * (fontScalePercent / 100));

  const handleTapActiveItem = () => {
    if (currentCount >= activeItem.count) return;

    setFlashTap(true);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashTap(false), 150);

    const effectiveHaptics = hapticsEnabled && !feedbackMuted;
    const nextCount = currentCount + 1;
    const finishedThisItem = nextCount >= activeItem.count;

    onIncrementDhikr(activeItem.id);

    if (!finishedThisItem) {
      triggerHaptic(12, effectiveHaptics);
      if (!feedbackMuted) {
        playTasbeehTapSound();
      }
      return;
    }

    triggerHaptic(35, effectiveHaptics);
    if (!feedbackMuted) {
      playDhikrCompleteChime();
    }

    const allCompletedNow = chapter.items.every((candidate) => {
      const countVal =
        candidate.id === activeItem.id ? nextCount : (counts[candidate.id] ?? 0);
      return countVal >= candidate.count;
    });

    if (allCompletedNow) {
      clearActionTimers();
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        triggerHaptic([40, 60, 60], effectiveHaptics);
        if (!feedbackMuted) {
          playChapterCompleteChime();
        }
        setShowCompletion(true);
      }, 600);
      return;
    }

    if (autoScrollNext) {
      const nextAfter = chapter.items.findIndex(
        (candidate, idx) =>
          idx > safeIndex &&
          candidate.id !== activeItem.id &&
          (counts[candidate.id] ?? 0) < candidate.count
      );
      const nextBefore = chapter.items.findIndex(
        (candidate, idx) =>
          idx < safeIndex &&
          candidate.id !== activeItem.id &&
          (counts[candidate.id] ?? 0) < candidate.count
      );
      const nextIdx = nextAfter >= 0 ? nextAfter : nextBefore;
      if (nextIdx >= 0 && nextIdx !== safeIndex) {
        clearActionTimers();
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          transitionToIndex(nextIdx);
        }, 600);
      }
    }
  };

  const handleCopyItem = async (item: HisnDhikrItem) => {
    const formatted = formatDhikrShareText(chapter.title, item);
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

  const handleShareItem = async (item: HisnDhikrItem) => {
    const text = formatDhikrShareText(chapter.title, item);
    try {
      await Share.share({
        title: chapter.title,
        text,
        dialogTitle: 'مشاركة الذكر',
      });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('cancel') || msg.includes('dismiss')) {
        return;
      }
    }
    await handleCopyItem(item);
  };

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalItems - 1;
  const remainingUncompletedIdx = chapter.items.findIndex(
    (item, idx) => idx !== safeIndex && (counts[item.id] ?? 0) < item.count
  );

  return (
    <div className="space-y-5">
      {/* Curved Atmospheric Reader Header */}
      <header className="relative overflow-hidden rounded-b-3xl theme-header-gradient text-white px-5 pt-safe-compact pb-6 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-white" />

        <div className="relative z-10 max-w-2xl mx-auto space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="العودة"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs active:scale-95 transition-all shrink-0"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-xs text-white/80 truncate">{categoryTitle}</p>
                <h1 className="text-lg sm:text-xl font-bold leading-snug">
                  {chapter.title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !feedbackMuted;
                  onToggleFeedbackMuted();
                  onNotify(
                    nextMuted
                      ? 'تم كتم الصوت والاهتزاز'
                      : 'تم تفعيل الصوت والاهتزاز'
                  );
                }}
                aria-pressed={feedbackMuted}
                aria-label={
                  feedbackMuted ? 'إلغاء كتم الصوت والاهتزاز' : 'كتم الصوت والاهتزاز'
                }
                title={feedbackMuted ? 'إلغاء الكتم' : 'كتم الصوت والاهتزاز'}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs active:scale-95 transition-all"
              >
                {feedbackMuted ? (
                  <VolumeX className="w-5 h-5 text-amber-200" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(chapter.id);
                  onNotify(isFavorite ? 'أُزيل من المفضلة' : 'أُضيف إلى المفضلة');
                }}
                aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs active:scale-95 transition-all"
              >
                <Heart
                  className={`w-5 h-5 ${
                    isFavorite ? 'fill-rose-300 text-rose-300' : 'text-white'
                  }`}
                />
              </button>

              {anyProgress && (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  aria-label="إعادة عدادات هذا الباب"
                  title="تصفير الباب"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs active:scale-95 transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-white/90 tabular-nums">
              <span>
                أنجزت {d(completedItemsCount)} من {d(totalItems)}
              </span>
              <span className="font-bold">{d(chapterPercent)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  allItemsCompleted ? 'bg-emerald-300' : 'bg-amber-200'
                }`}
                style={{ width: `${chapterPercent}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Single Active Dhikr Focus Container */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-4">
        <article
          className={`relative overflow-hidden rounded-2xl border shadow-sm transition-all duration-150 ${
            itemCompleted
              ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
              : 'bg-app-surface dark:bg-app-surface-dark border-slate-200/80 dark:border-slate-800'
          } ${isTransitioning ? 'opacity-0 scale-[0.98]' : 'opacity-100'} ${
            flashTap ? 'scale-[0.99]' : 'scale-100'
          }`}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={handleTapActiveItem}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleTapActiveItem();
              }
            }}
            aria-label={
              itemCompleted
                ? 'ذكر مكتمل'
                : `المتبقي ${remaining} من ${activeItem.count}، اضغط للعدّ`
            }
            className={`p-5 sm:p-6 text-right select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
              itemCompleted ? 'cursor-default' : 'cursor-pointer'
            }`}
          >
            {/* Card Top Badges */}
            <div className="flex items-center justify-between gap-3 mb-4 text-xs tabular-nums">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-700 font-bold theme-text">
                الذكر {d(safeIndex + 1)} من {d(totalItems)}
              </span>

              {itemCompleted ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 font-bold text-emerald-700 dark:text-emerald-300">
                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                  <span>مكتمل</span>
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  التكرار: {d(activeItem.count)}
                </span>
              )}
            </div>

            {/* Sacred Vocalized Text */}
            <p
              className={`sacred-reading-text transition-colors ${
                itemCompleted
                  ? 'text-emerald-950/85 dark:text-emerald-100/85'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
              style={{ fontSize: `${sacredFontSizePx}px` }}
            >
              {activeItem.text}
            </p>

            {/* Virtue & Source */}
            {(() => {
              const shariaInfo = classifyDhikrSharia(activeItem);
              return (
                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  {activeItem.virtue && (
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {activeItem.virtue}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                      المصدر: {d(activeItem.source)}
                    </p>
                    {shariaInfo.explicitGrade && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 shrink-0">
                        {shariaInfo.explicitGrade}
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Footer Ring Counter & Copy / Share / Reset Actions */}
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ProgressRing
                  progress={itemProgress}
                  size={52}
                  strokeWidth={4.5}
                  trackClassName="text-slate-200 dark:text-slate-700"
                  indicatorClassName={
                    itemCompleted
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'theme-text'
                  }
                >
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center ${
                      itemCompleted
                        ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
                        : 'theme-bg-soft theme-text'
                    }`}
                  >
                    {itemCompleted ? (
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    ) : (
                      <span className="text-sm font-bold tabular-nums">
                        {d(currentCount)}
                      </span>
                    )}
                  </span>
                </ProgressRing>

                <div>
                  <p
                    className={`text-xs sm:text-sm font-bold ${
                      itemCompleted
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {itemCompleted ? 'تم الإنجاز' : 'اضغط للعد'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {d(currentCount)} / {d(activeItem.count)}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                {currentCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearActionTimers();
                      onResetDhikr(activeItem.id);
                    }}
                    aria-label="إعادة العداد"
                    title="إعادة العداد"
                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-app-inset dark:bg-app-inset-dark text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyItem(activeItem)}
                  aria-label="نسخ الذكر"
                  title="نسخ"
                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-app-inset dark:bg-app-inset-dark text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedId === activeItem.id ? (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleShareItem(activeItem)}
                  aria-label="مشاركة الذكر"
                  title="مشاركة"
                  className="w-9 h-9 flex items-center justify-center rounded-xl bg-app-inset dark:bg-app-inset-dark text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Slim Card Progress Bar */}
          <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                itemCompleted ? 'bg-emerald-500' : 'theme-bg'
              }`}
              style={{ width: `${Math.round(itemProgress * 100)}%` }}
            />
          </div>
        </article>

        {/* Previous / Next Navigation Buttons */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => transitionToIndex(safeIndex - 1)}
            className={`flex-1 min-h-[48px] py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              isFirst
                ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed'
                : 'bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.98]'
            }`}
          >
            <ArrowRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          {isLast ? (
            allItemsCompleted ? (
              <button
                type="button"
                onClick={() => setShowCompletion(true)}
                className="flex-1 min-h-[48px] py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm active:scale-[0.98]"
              >
                <span>عرض التهنئة</span>
                <Check className="w-4 h-4" />
              </button>
            ) : remainingUncompletedIdx >= 0 ? (
              <button
                type="button"
                onClick={() => transitionToIndex(remainingUncompletedIdx)}
                className="flex-1 min-h-[48px] py-3 px-4 rounded-xl theme-bg text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
              >
                <span>الذكر المتبقي</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="flex-1 min-h-[48px] py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed"
              >
                <span>الذكر التالي</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => transitionToIndex(safeIndex + 1)}
              className="flex-1 min-h-[48px] py-3 px-4 rounded-xl theme-bg text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
            >
              <span>الذكر التالي</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="إعادة تصفير هذا الباب"
        description="هل تريد إعادة جميع عدادات هذا الباب إلى الصفر؟"
        confirmLabel="نعم، إعادة التصفير"
        destructive
        onConfirm={() => {
          handleRestartChapter();
          setConfirmResetOpen(false);
          onNotify('تم تصفير عدادات الباب');
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
});
