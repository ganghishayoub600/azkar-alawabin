import type { HisnDhikrItem } from './hisn/types';
import { normalizeArabicSearch } from '../utils/themeAndDigits';

export type ExplicitShariaGrade =
  | 'قرآن كريم'
  | 'متفق عليه'
  | 'صحيح البخاري'
  | 'صحيح مسلم'
  | 'صححه الألباني'
  | 'حسنه الألباني'
  | null;

export interface DhikrShariaClassification {
  explicitGrade: ExplicitShariaGrade;
  isSecondarySource: boolean;
  hasInstructionalProse: boolean;
  reviewerNotes: string[];
}

const SECONDARY_SOURCE_PATTERNS = [
  'الأذكار للنووي',
  'مأثور عن السلف',
  'المغني لابن قدامة',
  'ابن السني',
  'الطبراني',
  'الحاكم',
  'البيهقي',
  'البغوي',
  'الأدب المفرد',
  'عمل اليوم والليلة',
  'الدارقطني',
  'ابن حبان',
  'الموطأ',
  'موطأ مالك',
  'الدارمي',
];

const INSTRUCTIONAL_PROSE_REGEX =
  /(^قراءه |^قراءه$|(?:^|\s)(?:يجمع كفيه|ينفث عن يساره|يقول مثل ما يقول المؤذن|يستقبل القبله|يضع يده على|عن عبد الله بن عمرو|ما من عبد يذنب|اذا دعي احدكم|اذا عطس احدكم|اذا سمعتم صياح الديكه|فان نسي في اوله فليقل|ومن سقاه الله لبنا فليقل)(?=\s|$))/;

/**
 * يستخرج درجة التوثيق حصراً متى نُصّ عليها صراحةً في حقل المصدر دون أي استنتاج أو اجتهاد.
 * ويستثني صراحةً كتاب «الأدب المفرد» للبخاري حتى لا يُخلط بصحيح البخاري.
 */
export function extractExplicitShariaGrade(source: string): ExplicitShariaGrade {
  const src = source.trim();
  if (!src) return null;

  if (/(^|[·\s])سورة\s/.test(src)) {
    return 'قرآن كريم';
  }

  const withoutAdabMufrad = src.replace(/البخاري في الأدب المفرد/g, '');
  const hasBukhari = withoutAdabMufrad.includes('البخاري');
  const hasMuslim = withoutAdabMufrad.includes('مسلم');

  if (src.includes('متفق عليه') || (hasBukhari && hasMuslim)) {
    return 'متفق عليه';
  }
  if (hasBukhari) {
    return 'صحيح البخاري';
  }
  if (hasMuslim) {
    return 'صحيح مسلم';
  }
  if (src.includes('صححه الألباني')) {
    return 'صححه الألباني';
  }
  if (src.includes('حسنه الألباني')) {
    return 'حسنه الألباني';
  }
  return null;
}

/**
 * تصنيف موحّد لكل ذكر يخدم واجهة القارئ وتقارير المختص الشرعي دون اختلاق أي حكم غير منصوص عليه.
 */
export function classifyDhikrSharia(
  item: Pick<HisnDhikrItem, 'text' | 'source'>
): DhikrShariaClassification {
  const explicitGrade = extractExplicitShariaGrade(item.source);
  const normalizedText = normalizeArabicSearch(item.text);

  const isSecondarySource = SECONDARY_SOURCE_PATTERNS.some((pat) =>
    item.source.includes(pat)
  );
  const hasInstructionalProse = INSTRUCTIONAL_PROSE_REGEX.test(normalizedText);

  const reviewerNotes: string[] = [];
  if (explicitGrade === null) {
    reviewerNotes.push('درجة الحديث غير محددة صراحةً — يحتاج اعتماد التخريج والحكم');
  }
  if (isSecondarySource && explicitGrade === null) {
    reviewerNotes.push('مصدر ثانوي/مسند غير الصحيحين دون درجة صريحة');
  } else if (isSecondarySource) {
    reviewerNotes.push('يتضمن مصدراً ثانوياً يُستحسن مراجعة عزوه');
  }
  if (hasInstructionalProse) {
    reviewerNotes.push('يتداخل النص الإرشادي/السردي مع لفظ الذكر');
  }

  return {
    explicitGrade,
    isSecondarySource,
    hasInstructionalProse,
    reviewerNotes,
  };
}

/**
 * ينسّق نص الذكر للنسخ والمشاركة الأصلية متضمناً المصدر والدرجة الصريحة إن وُجدت دون تكرار.
 */
export function formatDhikrShareText(
  chapterTitle: string,
  item: Pick<HisnDhikrItem, 'text' | 'source'>
): string {
  const { explicitGrade } = classifyDhikrSharia(item);
  const needsExplicitGradeSuffix =
    explicitGrade !== null &&
    explicitGrade !== 'متفق عليه' &&
    !item.source.includes(explicitGrade);

  const sourceLine = needsExplicitGradeSuffix
    ? `${item.source} (${explicitGrade})`
    : item.source;

  return `${chapterTitle}\n\n${item.text}\n\n— المصدر: ${sourceLine}`;
}

export interface AlarmSacredQuoteEntry {
  kind:
    | 'qiyam'
    | 'duha'
    | 'prayer'
    | 'custom_dhikr'
    | 'mon_thu_fasting'
    | 'friday_dua'
    | 'friday_kahf'
    | 'white_days';
  labelAr: string;
  text: string;
  source: string;
  explicitGrade: ExplicitShariaGrade;
}

const RAW_ALARM_SACRED_QUOTES: Array<Omit<AlarmSacredQuoteEntry, 'explicitGrade'>> = [
  {
    kind: 'qiyam',
    labelAr: 'منبّه قيام الليل',
    text: '﴿تَتَجَافَىٰ جُنُوبُهُمْ عَنِ الْمَضَاجِعِ يَدْعُونَ رَبَّهُمْ خَوْفًا وَطَمَعًا﴾',
    source: 'سورة السجدة: 16',
  },
  {
    kind: 'duha',
    labelAr: 'منبّه صلاة الضحى',
    text: '«يُصْبِحُ عَلَى كُلِّ سُلَامَى مِنْ أَحَدِكُمْ صَدَقَةٌ... وَيُجْزِئُ مِنْ ذَلِكَ رَكْعَتَانِ يَرْكَعُهُمَا مِنَ الضُّحَى»',
    source: 'رواه مسلم',
  },
  {
    kind: 'prayer',
    labelAr: 'تنبيهات الصلوات الخمس',
    text: '﴿إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا﴾',
    source: 'سورة النساء: 103',
  },
  {
    kind: 'custom_dhikr',
    labelAr: 'تنبيهات الأذكار المخصصة',
    text: '﴿يَا أَيُّهَا الَّذِينَ آمَنُوا اذْكُرُوا اللَّهَ ذِكْرًا كَثِيرًا ۝ وَسَبِّحُوهُ بُكْرَةً وَأَصِيلًا﴾',
    source: 'سورة الأحزاب: 41-42',
  },
  {
    kind: 'mon_thu_fasting',
    labelAr: 'تذكير صيام الاثنين والخميس',
    text: '«تُعْرَضُ الأَعْمَالُ يَوْمَ الاِثْنَيْنِ وَالْخَمِيسِ، فَأُحِبُّ أَنْ يُعْرَضَ عَمَلِي وَأَنَا صَائِمٌ»',
    source: 'رواه الترمذي',
  },
  {
    kind: 'friday_dua',
    labelAr: 'ساعة الاستجابة يوم الجمعة',
    text: '«يَوْمُ الْجُمُعَةِ اثْنَتَا عَشْرَةَ سَاعَةً، لَا يُوجَدُ فِيهَا عَبْدٌ مُسْلِمٌ يَسْأَلُ اللَّهَ شَيْئًا إِلَّا آتَاهُ إِيَّاهُ، فَالْتَمِسُوهَا آخِرَ سَاعَةٍ بَعْدَ الْعَصْرِ»',
    source: 'رواه أبو داود والنسائي والحاكم',
  },
  {
    kind: 'friday_kahf',
    labelAr: 'تذكير سورة الكهف يوم الجمعة',
    text: '«مَنْ قَرَأَ سُورَةَ الْكَهْفِ فِي يَوْمِ الْجُمُعَةِ أَضَاءَ لَهُ مِنَ النُّورِ مَا بَيْنَ الْجُمُعَتَيْنِ»',
    source: 'رواه الحاكم والبيهقي',
  },
  {
    kind: 'white_days',
    labelAr: 'تذكير صيام الأيام البيض',
    text: '«صِيَامُ ثَلَاثَةِ أَيَّامٍ مِنْ كُلِّ شَهْرٍ صِيَامُ الدَّهْرِ»',
    source: 'متفق عليه',
  },
];

export const ALARM_SACRED_QUOTES: readonly AlarmSacredQuoteEntry[] =
  RAW_ALARM_SACRED_QUOTES.map((q) => ({
    ...q,
    explicitGrade: extractExplicitShariaGrade(q.source),
  }));

export function getAlarmSacredQuote(
  kind: AlarmSacredQuoteEntry['kind']
): AlarmSacredQuoteEntry {
  return (
    ALARM_SACRED_QUOTES.find((q) => q.kind === kind) ??
    ALARM_SACRED_QUOTES[ALARM_SACRED_QUOTES.length - 1]
  );
}
