import { memo, useEffect, useState } from 'react';
import { Check, Palette, X } from 'lucide-react';
import { ACCENT_THEMES, AccentColorId } from '../utils/themeAndDigits';

export interface ThemePickerSheetProps {
  readonly open: boolean;
  readonly selectedAccent: AccentColorId;
  readonly onApply: (accent: AccentColorId) => void;
  readonly onClose: () => void;
}

export const ThemePickerSheet = memo(function ThemePickerSheet({
  open,
  selectedAccent,
  onApply,
  onClose,
}: Readonly<ThemePickerSheetProps>) {
  const [draftColor, setDraftColor] = useState<AccentColorId>(selectedAccent);

  useEffect(() => {
    if (open) {
      setDraftColor(selectedAccent);
    }
  }, [open, selectedAccent]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const draftTheme =
    ACCENT_THEMES.find((t) => t.id === draftColor) ?? ACCENT_THEMES[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-picker-title"
      onClick={onClose}
    >
      <section
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 px-5 pt-3 pb-safe-sheet shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drag Handle */}
        <div className="w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl theme-bg-soft theme-text flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <h2
              id="theme-picker-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              اختر لون الواجهة
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-full bg-app-inset dark:bg-app-inset-dark hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-5">
          اختر اللون المفضل لتخصيص مظهر التطبيق والهيدر والأزرار
        </p>

        {/* 6-Color Grid (2 Columns x 3 Rows) */}
        <div className="grid grid-cols-2 gap-3.5 mb-6">
          {ACCENT_THEMES.map((theme) => {
            const isSelected = draftColor === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setDraftColor(theme.id)}
                className={`relative flex items-center gap-3 p-3.5 rounded-xl transition-all active:scale-95 text-right ${
                  isSelected
                    ? 'border-2'
                    : 'border border-slate-200/80 dark:border-slate-700 bg-app-inset dark:bg-app-inset-dark hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
                style={
                  isSelected
                    ? {
                        borderColor: theme.primary,
                        backgroundColor: `${theme.primary}14`,
                      }
                    : undefined
                }
              >
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-xs text-white"
                  style={{ backgroundColor: theme.primary }}
                >
                  {isSelected && <Check className="w-4 h-4 stroke-[2.8]" />}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {theme.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Primary Confirmation CTA */}
        <button
          type="button"
          onClick={() => {
            onApply(draftColor);
            onClose();
          }}
          className="w-full min-h-[48px] py-3.5 rounded-2xl text-white text-sm sm:text-base font-bold shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
          style={{ backgroundColor: draftTheme.primary }}
        >
          تطبيق اللون
        </button>
      </section>
    </div>
  );
});
