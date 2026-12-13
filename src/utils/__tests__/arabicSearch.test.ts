import { describe, expect, it } from 'vitest';
import {
  ALL_HISN_CHAPTERS,
  HISN_CHAPTER_SEARCH_INDEX,
} from '../../data/azkarData';
import {
  matchesArabicTokens,
  normalizeArabicSearch,
  tokenizeArabicQuery,
} from '../themeAndDigits';

describe('Arabic search normalization & Hisn al-Muslim index', () => {
  it('strips full tashkeel, tatweel, honorific marks (\\u0610-\\u061A), and zero-width marks', () => {
    const raw =
      'بِسْمِ\u200F اللَّـهِ\u200B صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ\u0610\u0611 رَضِيَ اللَّهُ عَنْهُ\uFEFF';
    const normalized = normalizeArabicSearch(raw);
    expect(normalized).toBe('بسم الله صلي الله عليه وسلم رضي الله عنه');
  });

  it('normalizes all alef variants, taa marbuta, and alef maqsura', () => {
    expect(normalizeArabicSearch('أحمد إبراهيم آمن السماء')).toBe('احمد ابراهيم امن السماء');
    expect(normalizeArabicSearch('قراءةٌ سورةُ التوبةِ هُدَى مُوسَى')).toBe(
      'قراءه سوره التوبه هدى موسى'.replace(/ى/g, 'ي')
    );
    expect(normalizeArabicSearch('فاطمة إلى مستشفى')).toBe('فاطمه الي مستشفي');
  });

  it('normalizes Lam-Alef presentation ligatures (\\uFEF5-\\uFEFC) into لا', () => {
    const ligatures = '\uFEF5\uFEF6\uFEF7\uFEF8\uFEF9\uFEFA\uFEFB\uFEFC';
    expect(normalizeArabicSearch(ligatures)).toBe('لالالالالالالالا');
    expect(normalizeArabicSearch('الْإِسْ\uFEF7مِ وَالْخَ\uFEF5صِ')).toBe('الاسلام والخلاص');
  });

  it('splits Quranic, Arabic, and ASCII punctuation into clean token boundaries', () => {
    const raw = '﴿قُلْ هُوَ اللَّهُ أَحَدٌ۝﴾؛ «اللَّهُمَّ»، عَافِنِي: (ثَلَاثًا).';
    const normalized = normalizeArabicSearch(raw);
    expect(normalized).toBe('قل هو الله احد اللهم عافني ثلاثا');
    expect(tokenizeArabicQuery('«سُبْحَانَ اللَّهِ»، وَبِحَمْدِهِ!')).toEqual([
      'سبحان',
      'الله',
      'وبحمده',
    ]);
  });

  it('matches tokenized queries across the real 136-chapter search index regardless of diacritics or hamza', () => {
    expect(Object.keys(HISN_CHAPTER_SEARCH_INDEX)).toHaveLength(136);
    expect(ALL_HISN_CHAPTERS).toHaveLength(136);

    const morningTokens = tokenizeArabicQuery('اذكار الصباح');
    const morningHits = ALL_HISN_CHAPTERS.filter((ch) =>
      matchesArabicTokens(HISN_CHAPTER_SEARCH_INDEX[ch.id].normalizedFullText, morningTokens)
    ).map((ch) => ch.id);
    expect(morningHits).toContain('dn-2-morning');

    const eveningTokens = tokenizeArabicQuery('اذكار المساء');
    const eveningHits = ALL_HISN_CHAPTERS.filter((ch) =>
      matchesArabicTokens(HISN_CHAPTER_SEARCH_INDEX[ch.id].normalizedFullText, eveningTokens)
    ).map((ch) => ch.id);
    expect(eveningHits).toContain('dn-3-evening');

    const ayatKursiTokens = tokenizeArabicQuery('الله لا اله الا هو الحي القيوم');
    const kursiHits = ALL_HISN_CHAPTERS.filter((ch) =>
      matchesArabicTokens(HISN_CHAPTER_SEARCH_INDEX[ch.id].normalizedFullText, ayatKursiTokens)
    ).map((ch) => ch.id);
    expect(kursiHits.length).toBeGreaterThanOrEqual(2);
    expect(kursiHits).toContain('dn-2-morning');

    const emptyTokens = tokenizeArabicQuery('   ، ؛   ');
    expect(emptyTokens).toEqual([]);
  });
});
