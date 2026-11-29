export type HisnCategoryId =
  | 'day_night'
  | 'home_family'
  | 'food_drink'
  | 'joy_fear'
  | 'travel'
  | 'wudu_prayer'
  | 'tasbeehat'
  | 'hajj_umrah'
  | 'etiquette'
  | 'nature'
  | 'sickness_funeral';

export interface HisnDhikrItem {
  id: string;
  text: string;
  virtue?: string;
  source: string;
  count: number;
}

export interface HisnChapter {
  id: string;
  categoryId: HisnCategoryId;
  title: string;
  items: HisnDhikrItem[];
}

export interface HisnCategory {
  id: HisnCategoryId;
  title: string;
  iconName:
    | 'sun_moon'
    | 'home'
    | 'utensils'
    | 'heart_handshake'
    | 'compass'
    | 'book_open'
    | 'sparkles'
    | 'landmark'
    | 'users'
    | 'cloud_rain'
    | 'stethoscope';
  chapters: HisnChapter[];
}

export interface TasbeehFormula {
  id: string;
  text: string;
  virtue: string;
  defaultTarget: number;
  isCustom?: boolean;
}
