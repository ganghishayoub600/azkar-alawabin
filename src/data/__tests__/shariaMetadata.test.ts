import { describe, expect, it } from 'vitest';
import { ALL_HISN_CHAPTERS, HISN_CATEGORIES } from '../azkarData';
import {
  ALARM_SACRED_QUOTES,
  classifyDhikrSharia,
  extractExplicitShariaGrade,
  formatDhikrShareText,
  getAlarmSacredQuote,
} from '../shariaMetadata';

describe('shariaMetadata & Hisn al-Muslim corpus integrity', () => {
  it('verifies complete 11 categories, 136 chapters, and 241 unique adhkar items', () => {
    expect(HISN_CATEGORIES).toHaveLength(11);
    expect(ALL_HISN_CHAPTERS).toHaveLength(136);

    const allItems = ALL_HISN_CHAPTERS.flatMap((ch) => ch.items);
    expect(allItems).toHaveLength(241);

    const uniqueIds = new Set(allItems.map((i) => i.id));
    expect(uniqueIds.size).toBe(241);

    for (const item of allItems) {
      expect(item.text.trim().length).toBeGreaterThan(0);
      expect(item.source.trim().length).toBeGreaterThan(0);
      expect(item.count).toBeGreaterThanOrEqual(1);
    }
  });

  it('extracts ONLY explicit gradings and never misclassifies Adab al-Mufrad as Sahih al-Bukhari', () => {
    // Explicit grades
    expect(extractExplicitShariaGrade('سورة البقرة: 255')).toBe('قرآن كريم');
    expect(extractExplicitShariaGrade('متفق عليه')).toBe('متفق عليه');
    expect(extractExplicitShariaGrade('رواه البخاري ومسلم')).toBe('متفق عليه');
    expect(extractExplicitShariaGrade('رواه البخاري')).toBe('صحيح البخاري');
    expect(extractExplicitShariaGrade('رواه مسلم')).toBe('صحيح مسلم');
    expect(extractExplicitShariaGrade('رواه أبو داود وصححه الألباني')).toBe('صححه الألباني');
    expect(extractExplicitShariaGrade('رواه الترمذي وحسنه الألباني')).toBe('حسنه الألباني');

    // Critical guard: Adab al-Mufrad is NOT Sahih al-Bukhari
    expect(extractExplicitShariaGrade('رواه البخاري في الأدب المفرد')).toBeNull();
    expect(extractExplicitShariaGrade('رواه البخاري في الأدب المفرد ومسلم')).toBe('صحيح مسلم');

    // Must NEVER fabricate/infer unstated grades for Four Sunan / Ahmad / Hakim / Nawawi
    expect(extractExplicitShariaGrade('رواه أبو داود والترمذي')).toBeNull();
    expect(extractExplicitShariaGrade('رواه أحمد')).toBeNull();
    expect(extractExplicitShariaGrade('ذكره النووي في الأذكار')).toBeNull();
    expect(extractExplicitShariaGrade('')).toBeNull();
  });

  it('flags ungraded items, secondary sources, and instructional-prose items for specialist review', () => {
    const allItems = ALL_HISN_CHAPTERS.flatMap((ch) => ch.items);
    const classified = allItems.map((item) => ({
      item,
      meta: classifyDhikrSharia(item),
    }));

    const ungraded = classified.filter((entry) => entry.meta.explicitGrade === null);
    const secondary = classified.filter((entry) => entry.meta.isSecondarySource);
    const prose = classified.filter((entry) => entry.meta.hasInstructionalProse);

    // Every ungraded item must carry a reviewer note
    for (const entry of ungraded) {
      expect(entry.meta.reviewerNotes.length).toBeGreaterThanOrEqual(1);
    }
    expect(secondary.length).toBeGreaterThan(0);

    // Verify Arabic boundary regex matches all key instructional/narrative adhkar accurately
    const proseIds = new Set(prose.map((entry) => entry.item.id));
    expect(proseIds.has('dn-4-1')).toBe(true); // يجمع كفيه...
    expect(proseIds.has('dn-7-1')).toBe(true); // ينفث عن يساره...
    expect(proseIds.has('wp-16-10')).toBe(true); // قراءة سور الإخلاص...
    expect(proseIds.has('ts-8-1')).toBe(true); // عن عبد الله بن عمرو...
    expect(prose.length).toBeGreaterThanOrEqual(10);
  });

  it('formats share text cleanly with chapter title, text, source, and non-duplicated explicit grade', () => {
    const muslimText = formatDhikrShareText('أذكار الصباح', {
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
      source: 'رواه مسلم',
    });
    expect(muslimText).toContain('أذكار الصباح');
    expect(muslimText).toContain('— المصدر: رواه مسلم (صحيح مسلم)');

    const agreedText = formatDhikrShareText('أذكار النوم', {
      text: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي',
      source: 'متفق عليه',
    });
    expect(agreedText).toContain('— المصدر: متفق عليه');
    expect(agreedText).not.toContain('(متفق عليه)');

    const explicitAlbanianText = formatDhikrShareText('أذكار الأذان', {
      text: 'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ',
      source: 'رواه البخاري وصححه الألباني',
    });
    expect(explicitAlbanianText).toContain('— المصدر: رواه البخاري وصححه الألباني');
  });

  it('contains all 8 alarm sacred quotes with valid metadata and citations', () => {
    expect(ALARM_SACRED_QUOTES).toHaveLength(8);
    const expectedKinds = [
      'qiyam',
      'duha',
      'prayer',
      'custom_dhikr',
      'mon_thu_fasting',
      'friday_dua',
      'friday_kahf',
      'white_days',
    ] as const;

    for (const kind of expectedKinds) {
      const entry = getAlarmSacredQuote(kind);
      expect(entry.kind).toBe(kind);
      expect(entry.labelAr.trim().length).toBeGreaterThan(0);
      expect(entry.text.trim().length).toBeGreaterThan(0);
      expect(entry.source.trim().length).toBeGreaterThan(0);
    }
  });
});
