import { DAY_NIGHT_CHAPTERS, HOME_FAMILY_CHAPTERS } from './hisn/part1_dayAndHome';
import {
  FOOD_DRINK_CHAPTERS,
  JOY_FEAR_CHAPTERS,
  TRAVEL_CHAPTERS,
} from './hisn/part2_foodFearTravel';
import {
  HAJJ_UMRAH_CHAPTERS,
  TASBEEHAT_CHAPTERS,
  WUDU_PRAYER_CHAPTERS,
} from './hisn/part3_prayerAndTasbeeh';
import {
  ETIQUETTE_CHAPTERS,
  NATURE_CHAPTERS,
  SICKNESS_FUNERAL_CHAPTERS,
} from './hisn/part4_etiquetteNatureSickness';
import {
  HisnCategory,
  HisnCategoryId,
  HisnChapter,
  HisnDhikrItem,
  TasbeehFormula,
} from './hisn/types';
import { normalizeArabicSearch } from '../utils/themeAndDigits';

export type { HisnCategory, HisnCategoryId, HisnChapter, HisnDhikrItem, TasbeehFormula };

/**
 * جميع تصنيفات حصن المسلم الـ 11 (إجمالي 136 باباً كاملة بالتشكيل)
 */
export const HISN_CATEGORIES: HisnCategory[] = [
  {
    id: 'day_night',
    title: 'اليوم والليلة',
    iconName: 'sun_moon',
    chapters: DAY_NIGHT_CHAPTERS, // 7
  },
  {
    id: 'home_family',
    title: 'البيت والأهل',
    iconName: 'home',
    chapters: HOME_FAMILY_CHAPTERS, // 14
  },
  {
    id: 'food_drink',
    title: 'الطعام والشراب',
    iconName: 'utensils',
    chapters: FOOD_DRINK_CHAPTERS, // 7
  },
  {
    id: 'joy_fear',
    title: 'الفرح والخوف',
    iconName: 'heart_handshake',
    chapters: JOY_FEAR_CHAPTERS, // 15
  },
  {
    id: 'travel',
    title: 'السفر والتنقل',
    iconName: 'compass',
    chapters: TRAVEL_CHAPTERS, // 11
  },
  {
    id: 'wudu_prayer',
    title: 'الوضوء والصلاة',
    iconName: 'book_open',
    chapters: WUDU_PRAYER_CHAPTERS, // 19
  },
  {
    id: 'tasbeehat',
    title: 'التسابيح',
    iconName: 'sparkles',
    chapters: TASBEEHAT_CHAPTERS, // 9
  },
  {
    id: 'hajj_umrah',
    title: 'الحج والعمرة',
    iconName: 'landmark',
    chapters: HAJJ_UMRAH_CHAPTERS, // 8
  },
  {
    id: 'etiquette',
    title: 'التعامل والآداب',
    iconName: 'users',
    chapters: ETIQUETTE_CHAPTERS, // 23
  },
  {
    id: 'nature',
    title: 'الطبيعة',
    iconName: 'cloud_rain',
    chapters: NATURE_CHAPTERS, // 10
  },
  {
    id: 'sickness_funeral',
    title: 'المرض والجنائز',
    iconName: 'stethoscope',
    chapters: SICKNESS_FUNERAL_CHAPTERS, // 13
  },
];

export const ALL_HISN_CHAPTERS: HisnChapter[] = HISN_CATEGORIES.flatMap(
  (cat) => cat.chapters
);

export const HISN_CATEGORY_BY_ID: Record<HisnCategoryId, HisnCategory> = Object.fromEntries(
  HISN_CATEGORIES.map((cat) => [cat.id, cat])
) as Record<HisnCategoryId, HisnCategory>;

export const HISN_CHAPTER_BY_ID: Record<string, HisnChapter> = Object.fromEntries(
  ALL_HISN_CHAPTERS.map((chapter) => [chapter.id, chapter])
);

export const HISN_ITEM_BY_ID: Record<string, HisnDhikrItem & { chapterId: string }> =
  Object.fromEntries(
    ALL_HISN_CHAPTERS.flatMap((chapter) =>
      chapter.items.map((item) => [item.id, { ...item, chapterId: chapter.id }])
    )
  );

export interface ChapterSearchEntry {
  chapter: HisnChapter;
  normalizedTitleAndCategory: string;
  normalizedFullText: string;
}

/**
 * فهرس بحث مُطبّع مسبقاً لجميع أبواب الأذكار (136 باباً) لتسريع البحث الفوري
 * وتجاهل التشكيل والهمزات دون إعادة معالجة النصوص مع كل حرف.
 */
export const HISN_CHAPTER_SEARCH_INDEX: Record<string, ChapterSearchEntry> = Object.fromEntries(
  ALL_HISN_CHAPTERS.map((chapter) => {
    const categoryTitle = HISN_CATEGORY_BY_ID[chapter.categoryId]?.title ?? '';
    const normalizedTitleAndCategory = normalizeArabicSearch(`${chapter.title} ${categoryTitle}`);
    const itemsCombined = chapter.items
      .map((item) => (item.virtue ? `${item.text} ${item.virtue}` : item.text))
      .join(' ');
    const normalizedFullText = `${normalizedTitleAndCategory} ${normalizeArabicSearch(itemsCombined)}`;
    return [
      chapter.id,
      {
        chapter,
        normalizedTitleAndCategory,
        normalizedFullText,
      },
    ];
  })
);

// الأذكار اليومية الأساسية لحساب نسبة الإنجاز اليومي في الشاشة الرئيسية
export const DAILY_ESSENTIAL_CHAPTER_IDS = [
  'dn-2-morning',
  'dn-3-evening',
  'dn-4-sleep',
  'wp-16-after-salam',
] as const;

export const DAILY_ESSENTIAL_ITEMS: HisnDhikrItem[] = DAILY_ESSENTIAL_CHAPTER_IDS.flatMap(
  (id) => HISN_CHAPTER_BY_ID[id]?.items ?? []
);

export const DEFAULT_TASBEEH_FORMULAS: TasbeehFormula[] = [
  {
    id: 'tasbeeh-subhanallah',
    text: 'سُبْحَانَ اللَّهِ',
    virtue: 'تُكتب له ألف حسنة أو تُحط عنه ألف خطيئة لمن سبّح مائة تسبيحة.',
    defaultTarget: 33,
  },
  {
    id: 'tasbeeh-alhamdulillah',
    text: 'الْحَمْدُ لِلَّهِ',
    virtue: 'الحمد لله تملأ الميزان.',
    defaultTarget: 33,
  },
  {
    id: 'tasbeeh-allahuakbar',
    text: 'اللَّهُ أَكْبَرُ',
    virtue: 'من أحب الكلام إلى الله تعالى.',
    defaultTarget: 33,
  },
  {
    id: 'tasbeeh-subhan-bihamdihi',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    virtue: 'كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن.',
    defaultTarget: 100,
  },
  {
    id: 'tasbeeh-istighfar',
    text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
    virtue: 'مفتاح الفرج والرزق وتكفير الذنوب.',
    defaultTarget: 100,
  },
  {
    id: 'tasbeeh-tahlil',
    text: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    virtue: 'أفضل الذكر لا إله إلا الله، ومن قالها مائة مرة كانت له عدل عشر رقاب.',
    defaultTarget: 100,
  },
  {
    id: 'tasbeeh-salawat',
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    virtue: 'من صلى علي واحدة صلى الله عليه بها عشراً.',
    defaultTarget: 100,
  },
  {
    id: 'tasbeeh-hawqalah',
    text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    virtue: 'كنز من كنوز الجنة.',
    defaultTarget: 33,
  },
];
