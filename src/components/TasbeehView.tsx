import React, { memo, useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus, RotateCcw, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { TasbeehFormula } from '../data/azkarData';
import { TasbeehState, triggerHaptic } from '../hooks/useAdhkarStore';
import { playChapterCompleteChime, playTasbeehTapSound } from '../utils/alarmAudio';
import { formatDigits } from '../utils/themeAndDigits';
import { ConfirmDialog } from './ConfirmDialog';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';
import { ProgressRing } from './ProgressRing';

export interface TasbeehViewProps {
  readonly tasbeeh: TasbeehState;
  readonly formulas: readonly TasbeehFormula[];
  readonly useArabicDigits: boolean;
  readonly hapticsEnabled: boolean;
  readonly feedbackMuted: boolean;
  readonly onTap: () => void;
  readonly onSelectFormula: (formulaId: string) => void;
  readonly onSetTarget: (target: number) => void;
  readonly onResetCurrent: () => void;
  readonly onResetAll: () => void;
  readonly onAddCustomFormula: (text: string) => void;
  readonly onRemoveCustomFormula: (formulaId: string) => void;
  readonly onToggleFeedbackMuted: () => void;
  readonly onNotify: (message: string) => void;
}

const TARGET_OPTIONS = [
  { value: 33, label: '33' },
  { value: 100, label: '100' },
  { value: 0, label: '∞' },
];

export const TasbeehView = memo(function TasbeehView({
  tasbeeh,
  formulas,
  useArabicDigits,
  hapticsEnabled,
  feedbackMuted,
  onTap,
  onSelectFormula,
  onSetTarget,
  onResetCurrent,
  onResetAll,
  onAddCustomFormula,
  onRemoveCustomFormula,
  onToggleFeedbackMuted,
  onNotify,
}: Readonly<TasbeehViewProps>) {
  const [pulse, setPulse] = useState(false);
  const [rippleKey, setRippleKey] = useState(0);
  const [confirmMode, setConfirmMode] = useState<'none' | 'current' | 'all'>('none');
  const [formulaSheetOpen, setFormulaSheetOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!formulaSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormulaSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formulaSheetOpen]);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);

  const activeFormula =
    formulas.find((f) => f.id === tasbeeh.selectedFormulaId) ?? formulas[0];

  const completedRounds =
    tasbeeh.target > 0 ? Math.floor(tasbeeh.currentCount / tasbeeh.target) : 0;

  const cycleDisplayCount =
    tasbeeh.target > 0 && tasbeeh.currentCount > 0
      ? ((tasbeeh.currentCount - 1) % tasbeeh.target) + 1
      : tasbeeh.currentCount;

  const cycleProgress =
    tasbeeh.target > 0
      ? tasbeeh.currentCount === 0
        ? 0
        : cycleDisplayCount / tasbeeh.target
      : Math.min(1, (tasbeeh.currentCount % 100) / 100);

  const countFontClass =
    tasbeeh.currentCount >= 10000
      ? 'text-4xl'
      : tasbeeh.currentCount >= 1000
      ? 'text-5xl'
      : 'text-6xl';

  const handleTap = () => {
    setPulse(true);
    setRippleKey((k) => k + 1);
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulse(false), 150);

    const nextCount = tasbeeh.currentCount + 1;
    const hitTarget = tasbeeh.target > 0 && nextCount % tasbeeh.target === 0;
    const effectiveHaptics = hapticsEnabled && !feedbackMuted;

    if (hitTarget) {
      triggerHaptic([35, 60, 45], effectiveHaptics);
      if (!feedbackMuted) {
        playChapterCompleteChime();
      }
      onNotify(`أتممت ${d(nextCount)} تسبيحة — تقبّل الله`);
    } else {
      triggerHaptic(12, effectiveHaptics);
      if (!feedbackMuted) {
        playTasbeehTapSound();
      }
    }

    onTap();
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    onAddCustomFormula(cleaned);
    setCustomInput('');
    setFormulaSheetOpen(false);
    onNotify('تمت إضافة صيغة الذكر للسبحة');
  };

  return (
    <div className="min-h-[calc(100dvh-5.5rem)] flex flex-col">
      {/* Curved Theme Top Header with Mute Toggle, Reset Pill, Target Selector & Formula Picker */}
      <header className="relative overflow-hidden rounded-b-3xl theme-header-gradient text-white px-5 pt-safe-compact pb-6 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-white" />

        <div className="relative z-10 max-w-3xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-bold">السبحة الإلكترونية</h1>

            <div className="flex items-center gap-2">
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
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs active:scale-95 transition-all"
              >
                {feedbackMuted ? (
                  <VolumeX className="w-5 h-5 text-amber-200" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setConfirmMode('current')}
                disabled={tasbeeh.currentCount === 0}
                aria-label="تصفير العداد"
                className="min-h-[40px] px-4 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-45 border border-white/20 backdrop-blur-xs text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>تصفير</span>
              </button>
            </div>
          </div>

          {/* Second Control Row: (33 | 100 | ∞) + Formula Selector Pill */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="تحديد هدف التسبيح"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-black/18 border border-white/15 backdrop-blur-xs"
            >
              {TARGET_OPTIONS.map((opt) => {
                const active = tasbeeh.target === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetTarget(opt.value)}
                    className={`min-h-[36px] min-w-[50px] px-3.5 rounded-full text-sm font-bold tabular-nums transition-all ${
                      active
                        ? 'bg-white theme-text-solid shadow-xs'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {opt.value === 0 ? '∞' : d(opt.label)}
                  </button>
                );
              })}
            </div>

            {/* Formula Picker Pill */}
            <button
              type="button"
              onClick={() => setFormulaSheetOpen(true)}
              className="min-h-[40px] px-4 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-xs text-xs font-bold inline-flex items-center gap-1.5 max-w-full sm:max-w-[240px] truncate transition-all active:scale-95"
            >
              <span className="truncate">{activeFormula.text}</span>
              <ChevronDown className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Full Tap-Anywhere Interactive Tasbeeh Area */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleTap}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTap();
          }
        }}
        aria-label={`اضغط في أي مكان للتسبيح — العدد الحالي ${tasbeeh.currentCount}`}
        className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 flex flex-col items-center justify-between gap-6 cursor-pointer select-none focus:outline-none"
      >
        {/* Active Formula Display */}
        <div className="text-center max-w-xl space-y-1.5">
          <p className="font-sacred text-2xl sm:text-3xl font-bold leading-[1.9] text-slate-900 dark:text-slate-100 [text-wrap:balance]">
            {activeFormula.text}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {activeFormula.virtue}
          </p>
        </div>

        {/* Center Progress Ring + Tap Core + Hint Below */}
        <div className="flex flex-col items-center gap-3.5">
          <div
            className={`relative transition-transform duration-150 ${
              pulse ? 'scale-[0.95]' : 'scale-100'
            }`}
          >
            {rippleKey > 0 && (
              <span
                key={rippleKey}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 theme-border animate-tasbeeh-ripple"
              />
            )}

            <ProgressRing
              progress={cycleProgress}
              size={252}
              strokeWidth={11}
              trackClassName="text-slate-200 dark:text-slate-800"
              indicatorClassName="theme-text"
            >
              <div className="w-[212px] h-[212px] rounded-full bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 shadow-lg flex items-center justify-center px-3">
                <span
                  className={`${countFontClass} font-extrabold tabular-nums text-slate-900 dark:text-slate-100 leading-none`}
                >
                  {d(tasbeeh.currentCount)}
                </span>
              </div>
            </ProgressRing>
          </div>

          <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            اضغط في أي مكان للتسبيح
          </span>
        </div>

        {/* Bottom 4-Column Stats Summary Card & Reset Link */}
        <div
          className="w-full flex flex-col items-center gap-3"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <div className="w-full rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">الدورات</p>
                <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {d(completedRounds)}
                </p>
              </div>
              <div className="border-r border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">الهدف</p>
                <p className="text-lg font-bold tabular-nums theme-text mt-0.5">
                  {tasbeeh.target === 0 ? '∞' : d(tasbeeh.target)}
                </p>
              </div>
              <div className="border-r border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">اليوم</p>
                <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {d(tasbeeh.todayTotal)}
                </p>
              </div>
              <div className="border-r border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">الإجمالي</p>
                <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {d(tasbeeh.lifetimeTotal)}
                </p>
              </div>
            </div>
          </div>

          {tasbeeh.lifetimeTotal > 0 && (
            <button
              type="button"
              onClick={() => setConfirmMode('all')}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 underline underline-offset-4 transition-colors"
            >
              تصفير المجموع الكلي
            </button>
          )}
        </div>
      </div>

      {/* Formula Selector Bottom Sheet */}
      {formulaSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormulaSheetOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                اختر صيغة الذكر
              </h2>
              <button
                type="button"
                onClick={() => setFormulaSheetOpen(false)}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {formulas.map((formula) => {
                const selected = formula.id === activeFormula.id;
                return (
                  <div key={formula.id} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectFormula(formula.id);
                        setFormulaSheetOpen(false);
                      }}
                      className={`flex-1 text-right px-3.5 py-3 rounded-2xl border transition-colors ${
                        selected
                          ? 'theme-bg-soft theme-border theme-text'
                          : 'border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <p className="font-sacred text-lg font-bold leading-relaxed">
                        {formula.text}
                      </p>
                    </button>
                    {formula.isCustom && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomFormula(formula.id)}
                        aria-label="حذف الصيغة"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddSubmit}
              className="px-4 pt-4 pb-safe-sheet border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-app-inset dark:bg-app-inset-dark"
            >
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="أضف صيغة ذكر جديدة..."
                maxLength={140}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!customInput.trim()}
                className="min-h-[44px] px-4 rounded-xl theme-bg text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-45"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmMode === 'current'}
        title="تصفير العداد الحالي"
        description="هل تريد إعادة عداد السبحة الحالي إلى الصفر؟ سيبقى مجموعك الكلي محفوظاً."
        confirmLabel="نعم، تصفير"
        onConfirm={() => {
          onResetCurrent();
          setConfirmMode('none');
          onNotify('تم تصفير العداد الحالي');
        }}
        onCancel={() => setConfirmMode('none')}
      />

      <ConfirmDialog
        open={confirmMode === 'all'}
        title="تصفير المجموع الكلي"
        description="سيتم تصفير العداد الحالي وتسبيح اليوم والمجموع الكلي نهائياً."
        confirmLabel="نعم، تصفير الكل"
        destructive
        onConfirm={() => {
          onResetAll();
          setConfirmMode('none');
          onNotify('تم تصفير سجل التسبيح بالكامل');
        }}
        onCancel={() => setConfirmMode('none')}
      />
    </div>
  );
});
