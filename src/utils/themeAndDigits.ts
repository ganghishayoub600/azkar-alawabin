export type AccentColorId = 'purple' | 'blue' | 'teal' | 'orange' | 'red' | 'pink';

export interface AccentThemeOption {
  id: AccentColorId;
  name: string;
  primary: string;
  dark: string;
  soft: string;
  deep: string;
  light: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  {
    id: 'purple',
    name: 'بنفسجي ملكي',
    primary: '#6B21A8',
    dark: '#581C87',
    soft: '#F3E8FF',
    deep: '#2E1065',
    light: '#C084FC',
  },
  {
    id: 'blue',
    name: 'أزرق',
    primary: '#1D4ED8',
    dark: '#1E40AF',
    soft: '#DBEAFE',
    deep: '#172554',
    light: '#60A5FA',
  },
  {
    id: 'teal',
    name: 'تركواز',
    primary: '#0F766E',
    dark: '#115E59',
    soft: '#CCFBF1',
    deep: '#042F2E',
    light: '#2DD4BF',
  },
  {
    id: 'orange',
    name: 'برتقالي',
    primary: '#EA580C',
    dark: '#C2410C',
    soft: '#FFEDD5',
    deep: '#431407',
    light: '#FB923C',
  },
  {
    id: 'red',
    name: 'أحمر',
    primary: '#DC2626',
    dark: '#B91C1C',
    soft: '#FEE2E2',
    deep: '#450A0A',
    light: '#F87171',
  },
  {
    id: 'pink',
    name: 'وردي',
    primary: '#DB2777',
    dark: '#BE185D',
    soft: '#FCE7F3',
    deep: '#500724',
    light: '#F472B6',
  },
];

export type SacredFontId = 'amiri' | 'scheherazade';

export interface SacredFontOption {
  id: SacredFontId;
  nameAr: string;
  nameEn: string;
  cssFamily: string;
  description: string;
}

export const SACRED_FONT_OPTIONS: SacredFontOption[] = [
  {
    id: 'amiri',
    nameAr: 'خط أميري',
    nameEn: 'Amiri',
    cssFamily: '"Amiri", Georgia, "Times New Roman", serif',
    description: 'خط نسخ كلاسيكي متوازن وواضح التشكيل',
  },
  {
    id: 'scheherazade',
    nameAr: 'خط شهرزاد',
    nameEn: 'Scheherazade New',
    cssFamily: '"Scheherazade New", Georgia, "Times New Roman", serif',
    description: 'خط نسخ تقليدي مريح للتلاوة الطويلة',
  },
];

export function applySacredTypography(fontId: SacredFontId, lineHeight: number): void {
  if (typeof document === 'undefined') return;
  const option = SACRED_FONT_OPTIONS.find((f) => f.id === fontId) ?? SACRED_FONT_OPTIONS[0];
  const clampedLH = Math.min(2.9, Math.max(1.7, lineHeight));
  const style = document.documentElement.style;
  style.setProperty('--font-sacred-active', option.cssFamily);
  style.setProperty('--sacred-line-height', String(clampedLH));
}

export function applyAccentTheme(colorId: AccentColorId): void {
  if (typeof document === 'undefined') return;
  const theme = ACCENT_THEMES.find((t) => t.id === colorId) ?? ACCENT_THEMES[0];
  const style = document.documentElement.style;
  style.setProperty('--theme-primary', theme.primary);
  style.setProperty('--theme-primary-dark', theme.dark);
  style.setProperty('--theme-primary-soft', theme.soft);
  style.setProperty('--theme-primary-deep', theme.deep);
  style.setProperty('--theme-primary-light', theme.light);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', theme.primary);
  }
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * يحوّل الأرقام في أي نص أو عدد بين الأرقام الإنجليزية (0-9) والأرقام العربية الهندية (٠-٩)
 */
export function formatDigits(value: string | number, useArabicDigits: boolean): string {
  const str = String(value);
  if (useArabicDigits) {
    return str.replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d);
  }
  return str
    .replace(/[٠-٩]/g, (d) => {
      const idx = ARABIC_INDIC_DIGITS.indexOf(d);
      return idx >= 0 ? String(idx) : d;
    })
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizeArabicSearch(text: string): string {
  return text
    .replace(/[\uFEF5\uFEF6]/g, 'لا')
    .replace(/[\uFEF7\uFEF8]/g, 'لا')
    .replace(/[\uFEF9\uFEFA]/g, 'لا')
    .replace(/[\uFEFB\uFEFC]/g, 'لا')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F\uFEFF]/g, '') // strip tashkeel, honorifics, quranic/invisible marks & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/[،؛؟«»﴿﴾۝۞()[\]{}"'.,:;!?\-–—…/\\|·•]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

export function tokenizeArabicQuery(query: string): string[] {
  const normalized = normalizeArabicSearch(query);
  return normalized ? normalized.split(' ') : [];
}

export function matchesArabicTokens(normalizedHaystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  for (let i = 0; i < tokens.length; i++) {
    if (!normalizedHaystack.includes(tokens[i])) return false;
  }
  return true;
}

export function formatArabicCount(
  count: number,
  singular: string,
  dual: string,
  plural3to10: string,
  singularAccusative: string,
  useArabicDigits: boolean
): string {
  const safe = Math.max(0, Math.floor(count));
  const d = (val: string | number) => formatDigits(val, useArabicDigits);
  if (safe === 1) return `${d(1)} ${singular}`;
  if (safe === 2) return dual;
  if (safe >= 3 && safe <= 10) return `${d(safe)} ${plural3to10}`;
  if (safe >= 11) return `${d(safe)} ${singularAccusative}`;
  return `${d(0)} ${singular}`;
}
