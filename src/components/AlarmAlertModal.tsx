import { memo, useEffect } from 'react';
import {
  BellRing,
  BookOpen,
  Calendar,
  Clock,
  HeartHandshake,
  MoonStar,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { ActiveAlarm } from '../hooks/useAdhkarStore';
import { playSereneChime } from '../utils/alarmAudio';
import { formatDigits } from '../utils/themeAndDigits';

export interface AlarmAlertModalProps {
  readonly alarm: ActiveAlarm | null;
  readonly soundEnabled: boolean;
  readonly useArabicDigits: boolean;
  readonly onDismiss: () => void;
  readonly onOpenTasbeeh: () => void;
  readonly onOpenChapter?: (chapterId: string) => void;
}

export const AlarmAlertModal = memo(function AlarmAlertModal({
  alarm,
  soundEnabled,
  useArabicDigits,
  onDismiss,
  onOpenTasbeeh,
  onOpenChapter,
}: Readonly<AlarmAlertModalProps>) {
  useEffect(() => {
    if (!alarm) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [alarm, onDismiss]);

  if (!alarm) return null;

  const d = (val: string | number) => formatDigits(val, useArabicDigits);
  const isQiyam = alarm.kind === 'qiyam';
  const isDuha = alarm.kind === 'duha';
  const isPrayer = alarm.kind === 'prayer';
  const isCustomDhikr = alarm.kind === 'custom_dhikr';
  const isMonThuFasting = alarm.kind === 'mon_thu_fasting';
  const isFridayDua = alarm.kind === 'friday_dua';
  const isFridayKahf = alarm.kind === 'friday_kahf';

  const sacredQuote = isQiyam
    ? '﴿تَتَجَافَىٰ جُنُوبُهُمْ عَنِ الْمَضَاجِعِ يَدْعُونَ رَبَّهُمْ خَوْفًا وَطَمَعًا﴾'
    : isDuha
    ? '«يُصْبِحُ عَلَى كُلِّ سُلَامَى مِنْ أَحَدِكُمْ صَدَقَةٌ... وَيُجْزِئُ مِنْ ذَلِكَ رَكْعَتَانِ يَرْكَعُهُمَا مِنَ الضُّحَى»'
    : isPrayer
    ? '﴿إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا﴾'
    : isCustomDhikr
    ? '﴿يَا أَيُّهَا الَّذِينَ آمَنُوا اذْكُرُوا اللَّهَ ذِكْرًا كَثِيرًا ۝ وَسَبِّحُوهُ بُكْرَةً وَأَصِيلًا﴾'
    : isMonThuFasting
    ? '«تُعْرَضُ الأَعْمَالُ يَوْمَ الاِثْنَيْنِ وَالْخَمِيسِ، فَأُحِبُّ أَنْ يُعْرَضَ عَمَلِي وَأَنَا صَائِمٌ»'
    : isFridayDua
    ? '«يَوْمُ الْجُمُعَةِ اثْنَتَا عَشْرَةَ سَاعَةً، لَا يُوجَدُ فِيهَا عَبْدٌ مُسْلِمٌ يَسْأَلُ اللَّهَ شَيْئًا إِلَّا آتَاهُ إِيَّاهُ، فَالْتَمِسُوهَا آخِرَ سَاعَةٍ بَعْدَ الْعَصْرِ»'
    : isFridayKahf
    ? '«مَنْ قَرَأَ سُورَةَ الْكَهْفِ فِي يَوْمِ الْجُمُعَةِ أَضَاءَ لَهُ مِنَ النُّورِ مَا بَيْنَ الْجُمُعَتَيْنِ»'
    : '«صِيَامُ ثَلَاثَةِ أَيَّامٍ مِنْ كُلِّ شَهْرٍ صِيَامُ الدَّهْرِ»';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 pb-safe bg-black/55 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-alert-title"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl theme-bg text-white flex items-center justify-center shrink-0">
              {isQiyam ? (
                <MoonStar className="w-6 h-6" />
              ) : isDuha ? (
                <Sun className="w-6 h-6" />
              ) : isPrayer ? (
                <Clock className="w-6 h-6" />
              ) : isCustomDhikr || isFridayKahf ? (
                <BookOpen className="w-6 h-6" />
              ) : isMonThuFasting ? (
                <Sparkles className="w-6 h-6" />
              ) : isFridayDua ? (
                <HeartHandshake className="w-6 h-6" />
              ) : (
                <Calendar className="w-6 h-6" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium theme-text inline-flex items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5" />
                <span>تنبيه بتوقيت ليبيا · {d(alarm.timeLabel)}</span>
              </p>
              <h2
                id="alarm-alert-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5"
              >
                {d(alarm.title)}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="إغلاق التنبيه"
            className="min-h-[40px] min-w-[40px] -mt-1 -ml-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {d(alarm.body)}
        </p>

        <div className="rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/70 dark:border-slate-800 p-4 font-sacred text-base sm:text-lg leading-loose text-slate-800 dark:text-slate-100 text-center">
          {sacredQuote}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {(isCustomDhikr || isFridayDua) && alarm.chapterId && onOpenChapter ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const targetChapter = alarm.chapterId!;
                  onDismiss();
                  onOpenChapter(targetChapter);
                }}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl theme-bg text-white text-sm font-bold transition-opacity hover:opacity-95 whitespace-nowrap"
              >
                {isFridayDua ? 'أدعية الاستغفار والتوبة' : 'قراءة الذكر الآن'}
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                إغلاق
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl theme-bg text-white text-sm font-bold transition-opacity hover:opacity-95 whitespace-nowrap"
            >
              حسناً، إيقاف التنبيه
            </button>
          )}

          {isQiyam && (
            <button
              type="button"
              onClick={() => {
                onDismiss();
                onOpenTasbeeh();
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              فتح السبحة
            </button>
          )}

          {soundEnabled && (
            <button
              type="button"
              onClick={playSereneChime}
              aria-label="إعادة سماع النغمة"
              className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
