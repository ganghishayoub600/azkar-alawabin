import { memo } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { formatDigits } from '../utils/themeAndDigits';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';

export interface DhikrCompletionViewProps {
  readonly chapterTitle: string;
  readonly totalItems: number;
  readonly useArabicDigits: boolean;
  readonly onBackToAdhkar: () => void;
  readonly onRestartChapter: () => void;
}

export const DhikrCompletionView = memo(function DhikrCompletionView({
  chapterTitle,
  totalItems,
  useArabicDigits,
  onBackToAdhkar,
  onRestartChapter,
}: Readonly<DhikrCompletionViewProps>) {
  const d = (val: string | number) => formatDigits(val, useArabicDigits);

  return (
    <div className="space-y-6">
      {/* Curved Atmospheric Header with 100% Progress */}
      <header className="relative overflow-hidden rounded-b-3xl theme-header-gradient text-white px-5 pt-safe-compact pb-6 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-white" />

        <div className="relative z-10 max-w-2xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToAdhkar}
              aria-label="العودة للأذكار"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/14 hover:bg-white/22 border border-white/18 backdrop-blur-xs active:scale-95 transition-all shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>

            <h1 className="text-lg sm:text-xl font-bold text-center leading-snug truncate">
              {chapterTitle}
            </h1>

            <div
              aria-hidden="true"
              className="w-[42px] h-[42px] flex items-center justify-center rounded-xl bg-white/10 text-amber-200 shrink-0"
            >
              <Sparkles className="w-5 h-5" />
            </div>
          </div>

          <div className="rounded-xl bg-white/12 border border-white/18 p-3.5 backdrop-blur-xs space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
              <span className="font-bold text-white">
                أنجزت {d(totalItems)} من {d(totalItems)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-xs font-bold">
                {d(100)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
              <div className="h-full w-full rounded-full bg-emerald-300 transition-all duration-500" />
            </div>
          </div>
        </div>
      </header>

      {/* Celebration Card */}
      <div className="max-w-lg mx-auto px-4 sm:px-6 pt-2">
        <section className="animate-pop-in rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 text-center shadow-sm space-y-6">
          {/* Emerald Achievement Badge */}
          <div className="mx-auto w-20 h-20 rounded-full bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <BadgeCheck className="w-9 h-9" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              تقبّل الله طاعتك!
            </h2>
            <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 leading-relaxed">
              أتممت جميع {chapterTitle} بنجاح.
            </p>
          </div>

          {/* Achievement Summary Box */}
          <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-800 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-right">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  عدد الأذكار المنجزة
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {d(totalItems)} من {d(totalItems)}
                </p>
              </div>
            </div>

            <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold tabular-nums shrink-0">
              مكتمل {d(100)}%
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onBackToAdhkar}
              className="w-full min-h-[48px] py-3.5 px-5 rounded-xl theme-bg text-white text-sm sm:text-base font-bold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <BookOpen className="w-5 h-5" />
              <span>العودة للأذكار</span>
            </button>

            <button
              type="button"
              onClick={onRestartChapter}
              className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-app-inset dark:bg-app-inset-dark theme-text border border-slate-200 dark:border-slate-700 text-sm sm:text-base font-bold hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              <span>قراءة مرة أخرى</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
});
