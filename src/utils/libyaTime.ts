/**
 * أدوات التوقيت الليبي (Africa/Tripoli — UTC+2)
 * وحساب مواقيت قيام الليل (المغرب، منتصف الليل، الثلث الأخير، الفجر)
 * وحساب مواعيد الأيام البيض (١٣، ١٤، ١٥ من كل شهر هجري).
 */

export const LIBYA_TIMEZONE = 'Africa/Tripoli';
export const LIBYA_UTC_OFFSET = 2; // UTC+2 طوال العام في ليبيا

export type LibyanRegionId = 'west' | 'central' | 'east' | 'south';

export interface LibyanRegion {
  id: LibyanRegionId;
  name: string;
}

export const LIBYAN_REGIONS: LibyanRegion[] = [
  { id: 'west', name: 'المنطقة الغربية والجبل' },
  { id: 'central', name: 'المنطقة الوسطى والجفرة' },
  { id: 'east', name: 'المنطقة الشرقية والواحات' },
  { id: 'south', name: 'المنطقة الجنوبية (فزان)' },
];

export interface LibyanCity {
  id: string;
  name: string;
  region: LibyanRegionId;
  lat: number;
  lng: number;
}

export const LIBYAN_CITIES: LibyanCity[] = [
  // المنطقة الغربية والجبل الغربي
  { id: 'tripoli', name: 'طرابلس', region: 'west', lat: 32.8872, lng: 13.1913 },
  { id: 'tajoura', name: 'تاجوراء', region: 'west', lat: 32.8817, lng: 13.3506 },
  { id: 'janzour', name: 'جنزور', region: 'west', lat: 32.8172, lng: 13.0111 },
  { id: 'qasr_bin_ghashir', name: 'قصر بن غشير', region: 'west', lat: 32.6881, lng: 13.1783 },
  { id: 'aziziya', name: 'العزيزية', region: 'west', lat: 32.5319, lng: 13.0175 },
  { id: 'zawiya', name: 'الزاوية', region: 'west', lat: 32.7571, lng: 12.7278 },
  { id: 'surman', name: 'صرمان', region: 'west', lat: 32.7567, lng: 12.5716 },
  { id: 'sabratha', name: 'صبراتة', region: 'west', lat: 32.7933, lng: 12.4843 },
  { id: 'ajaylat', name: 'العجيلات', region: 'west', lat: 32.7572, lng: 12.3763 },
  { id: 'zuwara', name: 'زوارة', region: 'west', lat: 32.9312, lng: 12.0820 },
  { id: 'al_jumayl', name: 'الجميل', region: 'west', lat: 32.8531, lng: 12.0617 },
  { id: 'regdalin', name: 'رقدالين', region: 'west', lat: 32.8886, lng: 12.0372 },
  { id: 'garabulli', name: 'القره بوللي', region: 'west', lat: 32.7481, lng: 13.7119 },
  { id: 'khoms', name: 'الخمس', region: 'west', lat: 32.6486, lng: 14.2619 },
  { id: 'msallata', name: 'مسلاتة', region: 'west', lat: 32.5819, lng: 14.0406 },
  { id: 'tarhuna', name: 'ترهونة', region: 'west', lat: 32.4350, lng: 13.6332 },
  { id: 'gharyan', name: 'غريان', region: 'west', lat: 32.1722, lng: 13.0203 },
  { id: 'asaba', name: 'الأصابعة', region: 'west', lat: 32.0319, lng: 12.8639 },
  { id: 'kikla', name: 'ككلة', region: 'west', lat: 32.0672, lng: 12.7689 },
  { id: 'yafran', name: 'يفرن', region: 'west', lat: 32.0633, lng: 12.5286 },
  { id: 'zintan', name: 'الزنتان', region: 'west', lat: 31.9316, lng: 12.2529 },
  { id: 'rujban', name: 'الرجبان', region: 'west', lat: 31.9547, lng: 12.1869 },
  { id: 'jadu', name: 'جادو', region: 'west', lat: 31.9550, lng: 12.0290 },
  { id: 'kabaw', name: 'كاباو', region: 'west', lat: 31.8428, lng: 11.3375 },
  { id: 'nalut', name: 'نالوت', region: 'west', lat: 31.8685, lng: 10.9812 },
  { id: 'wazin', name: 'وازن', region: 'west', lat: 31.9467, lng: 10.6683 },
  { id: 'ghadames', name: 'غدامس', region: 'west', lat: 30.1337, lng: 9.5007 },
  { id: 'derj', name: 'درج', region: 'west', lat: 30.1656, lng: 10.4586 },
  { id: 'mizda', name: 'مزدة', region: 'west', lat: 31.4493, lng: 12.9853 },
  { id: 'shwayrif', name: 'الشويرف', region: 'west', lat: 29.9833, lng: 14.2500 },
  { id: 'bani_walid', name: 'بني وليد', region: 'west', lat: 31.7615, lng: 13.9942 },

  // المنطقة الوسطى والجفرة
  { id: 'misrata', name: 'مصراتة', region: 'central', lat: 32.3754, lng: 15.0925 },
  { id: 'zliten', name: 'زليتن', region: 'central', lat: 32.4674, lng: 14.5687 },
  { id: 'tawergha', name: 'تاورغاء', region: 'central', lat: 32.0086, lng: 15.0539 },
  { id: 'abu_qurayn', name: 'أبوقرين', region: 'central', lat: 31.4419, lng: 15.2356 },
  { id: 'sirte', name: 'سرت', region: 'central', lat: 31.2089, lng: 16.5887 },
  { id: 'bin_jawad', name: 'بن جواد', region: 'central', lat: 30.8011, lng: 18.0867 },
  { id: 'ras_lanuf', name: 'رأس لانوف', region: 'central', lat: 30.4790, lng: 18.5625 },
  { id: 'brega', name: 'البريقة', region: 'central', lat: 30.4062, lng: 19.5739 },
  { id: 'hun', name: 'هون', region: 'central', lat: 29.1268, lng: 15.9477 },
  { id: 'waddan', name: 'ودان', region: 'central', lat: 29.1614, lng: 16.1389 },
  { id: 'sokna', name: 'سوكنة', region: 'central', lat: 29.0697, lng: 15.7836 },
  { id: 'zella', name: 'زلة', region: 'central', lat: 28.5467, lng: 17.5508 },

  // المنطقة الشرقية والواحات
  { id: 'benghazi', name: 'بنغازي', region: 'east', lat: 32.1194, lng: 20.0868 },
  { id: 'tocra', name: 'توكرة', region: 'east', lat: 32.5344, lng: 20.5775 },
  { id: 'marj', name: 'المرج', region: 'east', lat: 32.4926, lng: 20.8291 },
  { id: 'abyar', name: 'الأبيار', region: 'east', lat: 32.1897, lng: 20.5964 },
  { id: 'suluq', name: 'سلوق', region: 'east', lat: 31.6682, lng: 20.2521 },
  { id: 'qaminis', name: 'قمينس', region: 'east', lat: 31.6572, lng: 20.0156 },
  { id: 'ajdabiya', name: 'أجدابيا', region: 'east', lat: 30.7554, lng: 20.2263 },
  { id: 'bayda', name: 'البيضاء', region: 'east', lat: 32.7627, lng: 21.7551 },
  { id: 'shahat', name: 'شحات', region: 'east', lat: 32.8278, lng: 21.8622 },
  { id: 'susa', name: 'سوسة', region: 'east', lat: 32.8981, lng: 21.9631 },
  { id: 'qubba', name: 'القبة', region: 'east', lat: 32.7617, lng: 22.2422 },
  { id: 'derna', name: 'درنة', region: 'east', lat: 32.7670, lng: 22.6367 },
  { id: 'umm_al_rizam', name: 'أم الرزم', region: 'east', lat: 32.5297, lng: 23.0111 },
  { id: 'tobruk', name: 'طبرق', region: 'east', lat: 32.0836, lng: 23.9764 },
  { id: 'bardi', name: 'البردي', region: 'east', lat: 31.7564, lng: 25.0869 },
  { id: 'musaid', name: 'مساعد', region: 'east', lat: 31.5775, lng: 25.0439 },
  { id: 'jaghbub', name: 'الجغبوب', region: 'east', lat: 29.7425, lng: 24.5169 },
  { id: 'jalu', name: 'جالو', region: 'east', lat: 29.0331, lng: 21.5483 },
  { id: 'awjila', name: 'أوجلة', region: 'east', lat: 29.1081, lng: 21.2869 },
  { id: 'jikhira', name: 'اجخرة', region: 'east', lat: 29.3278, lng: 21.6300 },
  { id: 'kufra', name: 'الكفرة', region: 'east', lat: 24.1989, lng: 23.2909 },
  { id: 'tazirbu', name: 'تازربو', region: 'east', lat: 25.6736, lng: 21.0806 },

  // المنطقة الجنوبية (فزان)
  { id: 'sebha', name: 'سبها', region: 'south', lat: 27.0377, lng: 14.4283 },
  { id: 'brak', name: 'براك الشاطئ', region: 'south', lat: 27.5496, lng: 14.2714 },
  { id: 'idri', name: 'إدري الشاطئ', region: 'south', lat: 27.4471, lng: 13.0517 },
  { id: 'ubari', name: 'أوباري', region: 'south', lat: 26.5903, lng: 12.7751 },
  { id: 'bint_bayyah', name: 'بنت بية', region: 'south', lat: 26.6494, lng: 13.4383 },
  { id: 'al_ghurayfah', name: 'الغريفة', region: 'south', lat: 26.5269, lng: 12.9639 },
  { id: 'murzuq', name: 'مرزق', region: 'south', lat: 25.9155, lng: 13.9184 },
  { id: 'traghen', name: 'تراغن', region: 'south', lat: 25.9325, lng: 14.4267 },
  { id: 'umm_al_aranib', name: 'أم الأرانب', region: 'south', lat: 26.1353, lng: 14.7422 },
  { id: 'qatrun', name: 'القطرون', region: 'south', lat: 24.9514, lng: 14.6486 },
  { id: 'ghat', name: 'غات', region: 'south', lat: 24.9633, lng: 10.1800 },
  { id: 'al_awaynat', name: 'العوينات', region: 'south', lat: 25.7867, lng: 10.5567 },
];

export function getLibyanCityById(cityId: string): LibyanCity {
  return LIBYAN_CITIES.find((c) => c.id === cityId) ?? LIBYAN_CITIES[0];
}

export function isValidLibyanCityId(cityId: unknown): cityId is string {
  return typeof cityId === 'string' && LIBYAN_CITIES.some((c) => c.id === cityId);
}

// --- Cached Intl.DateTimeFormat Singletons (Avoids Re-Instantiating ICU Formatters Every Second) ---

let cachedLibyaPartsFormatter: Intl.DateTimeFormat | null | undefined;
let cachedHijriFullFormatter: Intl.DateTimeFormat | null | undefined;
let cachedGregFullFormatter: Intl.DateTimeFormat | null | undefined;
let cachedHijriNumFormatter: Intl.DateTimeFormat | null | undefined;
let cachedHijriMonthFormatter: Intl.DateTimeFormat | null | undefined;
let cachedShortGregFormatter: Intl.DateTimeFormat | null | undefined;
let cachedWeekdayFormatter: Intl.DateTimeFormat | null | undefined;

function createSafeFormatter(
  locales: string[],
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat | null {
  for (const locale of locales) {
    try {
      return new Intl.DateTimeFormat(locale, options);
    } catch {
      // Try next fallback locale
    }
  }
  return null;
}

function getLibyaPartsFormatter(): Intl.DateTimeFormat | null {
  if (cachedLibyaPartsFormatter === undefined) {
    cachedLibyaPartsFormatter = createSafeFormatter(['en-GB'], {
      timeZone: LIBYA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
  }
  return cachedLibyaPartsFormatter;
}

function getHijriFullFormatter(): Intl.DateTimeFormat | null {
  if (cachedHijriFullFormatter === undefined) {
    cachedHijriFullFormatter = createSafeFormatter(['ar-SA-u-ca-islamic-umalqura-nu-latn'], {
      timeZone: LIBYA_TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  return cachedHijriFullFormatter;
}

function getGregFullFormatter(): Intl.DateTimeFormat | null {
  if (cachedGregFullFormatter === undefined) {
    cachedGregFullFormatter = createSafeFormatter(['ar-LY-u-nu-latn', 'ar-EG-u-nu-latn'], {
      timeZone: LIBYA_TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  return cachedGregFullFormatter;
}

function getHijriNumFormatter(): Intl.DateTimeFormat | null {
  if (cachedHijriNumFormatter === undefined) {
    cachedHijriNumFormatter = createSafeFormatter(
      ['en-u-ca-islamic-umalqura-nu-latn', 'en-US-u-ca-islamic-umalqura-nu-latn'],
      {
        timeZone: LIBYA_TIMEZONE,
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }
    );
  }
  return cachedHijriNumFormatter;
}

function getHijriMonthFormatter(): Intl.DateTimeFormat | null {
  if (cachedHijriMonthFormatter === undefined) {
    cachedHijriMonthFormatter = createSafeFormatter(['ar-SA-u-ca-islamic-umalqura'], {
      timeZone: LIBYA_TIMEZONE,
      month: 'long',
    });
  }
  return cachedHijriMonthFormatter;
}

function getShortGregFormatter(): Intl.DateTimeFormat | null {
  if (cachedShortGregFormatter === undefined) {
    cachedShortGregFormatter = createSafeFormatter(['ar-LY-u-nu-latn', 'ar-EG-u-nu-latn'], {
      timeZone: LIBYA_TIMEZONE,
      day: 'numeric',
      month: 'long',
    });
  }
  return cachedShortGregFormatter;
}

function getWeekdayFormatter(): Intl.DateTimeFormat | null {
  if (cachedWeekdayFormatter === undefined) {
    cachedWeekdayFormatter = createSafeFormatter(['ar-LY-u-nu-latn', 'ar-EG-u-nu-latn'], {
      timeZone: LIBYA_TIMEZONE,
      weekday: 'long',
    });
  }
  return cachedWeekdayFormatter;
}

export interface LibyaDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  dateKey: string; // YYYY-MM-DD
  timeHHMM: string; // HH:MM (24h)
}

export function getLibyaDateParts(date: Date = new Date()): LibyaDateParts {
  const formatter = getLibyaPartsFormatter();
  if (formatter) {
    try {
      const parts = formatter.formatToParts(date);
      const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
      const year = get('year');
      const month = get('month');
      const day = get('day');
      const hour = get('hour') % 24;
      const minute = get('minute');
      const second = get('second');
      const pad = (n: number) => String(n).padStart(2, '0');
      return {
        year,
        month,
        day,
        hour,
        minute,
        second,
        dateKey: `${year}-${pad(month)}-${pad(day)}`,
        timeHHMM: `${pad(hour)}:${pad(minute)}`,
      };
    } catch {
      // Fall through to UTC+2 math fallback
    }
  }
  // Fallback strictly to UTC+2 math if Intl timeZone is unavailable
  const shifted = new Date(date.getTime() + LIBYA_UTC_OFFSET * 3600_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey: `${year}-${pad(month)}-${pad(day)}`,
    timeHHMM: `${pad(hour)}:${pad(minute)}`,
  };
}

export function getLibyaDateKey(date: Date = new Date()): string {
  return getLibyaDateParts(date).dateKey;
}

export function formatLibyaTime12h(hour24: number, minute: number): string {
  const normalizedH = ((hour24 % 24) + 24) % 24;
  const period = normalizedH >= 12 ? 'م' : 'ص';
  const h12 = normalizedH % 12 === 0 ? 12 : normalizedH % 12;
  const minStr = String(Math.floor(minute)).padStart(2, '0');
  return `${h12}:${minStr} ${period}`;
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return formatLibyaTime12h(h, m);
}

export function minutesToHHMM(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseHHMMToMinutes(hhmm: string): number {
  if (typeof hhmm !== 'string') return 150;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 150; // 02:30 fallback
  return ((Math.trunc(h) % 24) * 60 + (Math.trunc(m) % 60) + 1440) % 1440;
}

export function libyaMinutesToDate(
  year: number,
  month: number,
  day: number,
  minutesFromMidnight: number
): Date {
  const normalizedMin = ((Math.floor(minutesFromMidnight) % 1440) + 1440) % 1440;
  const hour = Math.floor(normalizedMin / 60);
  const minute = normalizedMin % 60;
  return new Date(Date.UTC(year, month - 1, day, hour - LIBYA_UTC_OFFSET, minute, 0, 0));
}

export function formatLibyaClockNow(date: Date = new Date()): string {
  const parts = getLibyaDateParts(date);
  return formatLibyaTime12h(parts.hour, parts.minute);
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
] as const;

export function getLibyaWeekdayIndex(date: Date = new Date()): number {
  const parts = getLibyaDateParts(date);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0)).getUTCDay();
}

export function getLibyaWeekdayAr(date: Date = new Date()): string {
  return ARABIC_WEEKDAYS[getLibyaWeekdayIndex(date)] ?? ARABIC_WEEKDAYS[0];
}

const formattedDatesCache = new Map<
  string,
  { weekday: string; hijri: string; gregorian: string }
>();

export function formatLibyaDates(date: Date = new Date()): {
  weekday: string;
  hijri: string;
  gregorian: string;
} {
  const parts = getLibyaDateParts(date);
  const cached = formattedDatesCache.get(parts.dateKey);
  if (cached) return cached;

  const weekdayIdx = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0)).getUTCDay();
  const weekday = ARABIC_WEEKDAYS[weekdayIdx] ?? ARABIC_WEEKDAYS[0];
  let hijri = '';
  let gregorian = '';

  const hasWeekday = (text: string) =>
    ARABIC_WEEKDAYS.some((dayName) => text.includes(dayName)) || text.includes('الإثنين');

  const hijriFormatter = getHijriFullFormatter();
  if (hijriFormatter) {
    try {
      const formattedHijri = hijriFormatter.format(date);
      hijri = formattedHijri
        ? hasWeekday(formattedHijri)
          ? formattedHijri
          : `${weekday}، ${formattedHijri}`
        : '';
    } catch {
      hijri = '';
    }
  }

  const gregFormatter = getGregFullFormatter();
  if (gregFormatter) {
    try {
      const formattedGregorian = gregFormatter.format(date);
      gregorian = formattedGregorian
        ? hasWeekday(formattedGregorian)
          ? formattedGregorian
          : `${weekday}، ${formattedGregorian}`
        : weekday;
    } catch {
      gregorian = weekday;
    }
  } else {
    gregorian = weekday;
  }

  const result = { weekday, hijri, gregorian };
  if (formattedDatesCache.size > 16) {
    formattedDatesCache.clear();
  }
  formattedDatesCache.set(parts.dateKey, result);
  return result;
}

// --- Astronomical Solar Calculations for Libya Night & Qiyam al-Layl ---

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  );
}

function solarPosition(jd: number): { declination: number; eqTime: number } {
  const d = jd - 2451545.0;
  const g = ((357.529 + 0.98560028 * d) % 360 + 360) % 360;
  const q = ((280.459 + 0.98564736 * d) % 360 + 360) % 360;
  const l =
    ((q + 1.915 * Math.sin(g * DEG2RAD) + 0.02 * Math.sin(2 * g * DEG2RAD)) % 360 +
      360) %
    360;
  const e = 23.439 - 0.00000036 * d;

  const ra =
    ((Math.atan2(Math.cos(e * DEG2RAD) * Math.sin(l * DEG2RAD), Math.cos(l * DEG2RAD)) *
      RAD2DEG) /
      15 +
      24) %
    24;

  const declination = Math.asin(Math.sin(e * DEG2RAD) * Math.sin(l * DEG2RAD)) * RAD2DEG;
  let eqTime = q / 15 - ra;
  if (eqTime > 12) eqTime -= 24;
  if (eqTime < -12) eqTime += 24;

  return { declination, eqTime };
}

// --- معايير حساب مواقيت الصلاة وفق تقويم الهيئة العامة للأوقاف والشؤون الإسلامية في ليبيا ---
export type PrayerId = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

/**
 * ثوابت حساب مواقيت الصلاة المعتمدة في التطبيق وفق تقويم الهيئة العامة للأوقاف الليبية.
 * تبقى قيم دقائق الاحتياط كما هي إلى حين اعتماد المراجعة الفلكية الرسمية.
 */
export const LIBYA_AWQAF_CONFIG = {
  timezone: LIBYA_TIMEZONE,
  utcOffsetHours: LIBYA_UTC_OFFSET,
  fajrAngleDeg: 19.5, // زاوية الفجر الصادق تحت الأفق
  ishaAngleDeg: 17.5, // زاوية العشاء تحت الأفق
  sunriseSunsetAngleDeg: 0.8333, // الانكسار الجوي + نصف قطر قرص الشمس
  asrShadowFactor: 1, // مذهب الجمهور (المالكي / الشافعي)
  duhaAfterSunriseMinutes: 15, // ارتفاع الشمس قيد رمح
  duhaBeforeDhuhrMinutes: 10, // قبيل وقت الاستواء والزوال
  offsetsMinutes: {
    fajr: 4.5,
    sunrise: -1.0,
    dhuhr: 3.5,
    asr: -0.5,
    maghrib: 3.5,
    isha: 4.0,
  } as Readonly<Record<PrayerId, number>>,
} as const;

function computeMidDayHour(dayStartJd: number, lng: number, approxLocalHours: number): number {
  const { eqTime } = solarPosition(
    dayStartJd + (approxLocalHours - LIBYA_AWQAF_CONFIG.utcOffsetHours) / 24
  );
  return 12 + LIBYA_AWQAF_CONFIG.utcOffsetHours - lng / 15 - eqTime;
}

function computeSolarAngleHour(
  dayStartJd: number,
  lat: number,
  lng: number,
  angleDeg: number,
  approxLocalHours: number,
  direction: 'beforeNoon' | 'afterNoon'
): number {
  const { declination, eqTime } = solarPosition(
    dayStartJd + (approxLocalHours - LIBYA_AWQAF_CONFIG.utcOffsetHours) / 24
  );
  const noon = 12 + LIBYA_AWQAF_CONFIG.utcOffsetHours - lng / 15 - eqTime;

  const cosVal =
    (-Math.sin(angleDeg * DEG2RAD) -
      Math.sin(lat * DEG2RAD) * Math.sin(declination * DEG2RAD)) /
    (Math.cos(lat * DEG2RAD) * Math.cos(declination * DEG2RAD));

  const clamped = Math.max(-1, Math.min(1, cosVal));
  const hourAngle = (Math.acos(clamped) * RAD2DEG) / 15;
  return direction === 'beforeNoon' ? noon - hourAngle : noon + hourAngle;
}

function computeAsrHourIterative(
  dayStartJd: number,
  lat: number,
  lng: number,
  approxLocalHours: number,
  shadowFactor: number = LIBYA_AWQAF_CONFIG.asrShadowFactor
): number {
  const { declination, eqTime } = solarPosition(
    dayStartJd + (approxLocalHours - LIBYA_AWQAF_CONFIG.utcOffsetHours) / 24
  );
  const noon = 12 + LIBYA_AWQAF_CONFIG.utcOffsetHours - lng / 15 - eqTime;

  const angleRad = Math.atan(
    1 / (shadowFactor + Math.tan(Math.abs(lat - declination) * DEG2RAD))
  );
  const cosVal =
    (Math.sin(angleRad) - Math.sin(lat * DEG2RAD) * Math.sin(declination * DEG2RAD)) /
    (Math.cos(lat * DEG2RAD) * Math.cos(declination * DEG2RAD));
  const clamped = Math.max(-1, Math.min(1, cosVal));
  const hourAngle = (Math.acos(clamped) * RAD2DEG) / 15;
  return noon + hourAngle;
}

export interface PrayerCalculationBreakdown {
  city: LibyanCity;
  year: number;
  month: number;
  day: number;
  rawHours: Record<PrayerId, number>;
  rawMinutesExact: Record<PrayerId, number>;
  rawMinutesRounded: Record<PrayerId, number>;
  offsetsMinutes: Record<PrayerId, number>;
  finalMinutes: Record<PrayerId, number>;
  zawalMinutesExact: number;
  zawalMinutesRounded: number;
  duhaStartMinutes: number;
  duhaEndVsAdjustedDhuhrMinutes: number;
  duhaEndVsRawZawalMinutes: number;
  duhaBestMinutes: number;
}

function evaluatePrayersBreakdownCore(
  year: number,
  month: number,
  day: number,
  city: LibyanCity
): PrayerCalculationBreakdown {
  const dayStartJd = julianDate(year, month, day);

  let fajrH = 5.0;
  let sunriseH = 6.5;
  let dhuhrH = 12.5;
  let asrH = 15.5;
  let maghribH = 18.0;
  let ishaH = 19.5;

  // 3 تكرارات فلكية لضمان تقارب ميل الشمس ومعادلة الزمن عند الزمن العالمي الفعلي لكل صلاة
  for (let i = 0; i < 3; i++) {
    fajrH = computeSolarAngleHour(
      dayStartJd,
      city.lat,
      city.lng,
      LIBYA_AWQAF_CONFIG.fajrAngleDeg,
      fajrH,
      'beforeNoon'
    );
    sunriseH = computeSolarAngleHour(
      dayStartJd,
      city.lat,
      city.lng,
      LIBYA_AWQAF_CONFIG.sunriseSunsetAngleDeg,
      sunriseH,
      'beforeNoon'
    );
    dhuhrH = computeMidDayHour(dayStartJd, city.lng, dhuhrH);
    asrH = computeAsrHourIterative(
      dayStartJd,
      city.lat,
      city.lng,
      asrH,
      LIBYA_AWQAF_CONFIG.asrShadowFactor
    );
    maghribH = computeSolarAngleHour(
      dayStartJd,
      city.lat,
      city.lng,
      LIBYA_AWQAF_CONFIG.sunriseSunsetAngleDeg,
      maghribH,
      'afterNoon'
    );
    ishaH = computeSolarAngleHour(
      dayStartJd,
      city.lat,
      city.lng,
      LIBYA_AWQAF_CONFIG.ishaAngleDeg,
      ishaH,
      'afterNoon'
    );
  }

  const rawHours: Record<PrayerId, number> = {
    fajr: fajrH,
    sunrise: sunriseH,
    dhuhr: dhuhrH,
    asr: asrH,
    maghrib: maghribH,
    isha: ishaH,
  };

  const rawMinutesExact: Record<PrayerId, number> = {
    fajr: fajrH * 60,
    sunrise: sunriseH * 60,
    dhuhr: dhuhrH * 60,
    asr: asrH * 60,
    maghrib: maghribH * 60,
    isha: ishaH * 60,
  };

  const rawMinutesRounded: Record<PrayerId, number> = {
    fajr: Math.round(rawMinutesExact.fajr),
    sunrise: Math.round(rawMinutesExact.sunrise),
    dhuhr: Math.round(rawMinutesExact.dhuhr),
    asr: Math.round(rawMinutesExact.asr),
    maghrib: Math.round(rawMinutesExact.maghrib),
    isha: Math.round(rawMinutesExact.isha),
  };

  const offsetsMinutes: Record<PrayerId, number> = {
    ...LIBYA_AWQAF_CONFIG.offsetsMinutes,
  };

  const finalMinutes: Record<PrayerId, number> = {
    fajr: Math.round(rawMinutesExact.fajr + offsetsMinutes.fajr),
    sunrise: Math.round(rawMinutesExact.sunrise + offsetsMinutes.sunrise),
    dhuhr: Math.round(rawMinutesExact.dhuhr + offsetsMinutes.dhuhr),
    asr: Math.round(rawMinutesExact.asr + offsetsMinutes.asr),
    maghrib: Math.round(rawMinutesExact.maghrib + offsetsMinutes.maghrib),
    isha: Math.round(rawMinutesExact.isha + offsetsMinutes.isha),
  };

  const zawalMinutesExact = rawMinutesExact.dhuhr;
  const zawalMinutesRounded = rawMinutesRounded.dhuhr;
  const duhaStartMinutes =
    finalMinutes.sunrise + LIBYA_AWQAF_CONFIG.duhaAfterSunriseMinutes;
  const duhaEndVsAdjustedDhuhrMinutes = Math.max(
    duhaStartMinutes + 30,
    finalMinutes.dhuhr - LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes
  );
  const duhaEndVsRawZawalMinutes = Math.max(
    duhaStartMinutes + 30,
    zawalMinutesRounded - LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes
  );
  const duhaBestMinutes = Math.round(
    (duhaStartMinutes + duhaEndVsAdjustedDhuhrMinutes) / 2
  );

  return {
    city,
    year,
    month,
    day,
    rawHours,
    rawMinutesExact,
    rawMinutesRounded,
    offsetsMinutes,
    finalMinutes,
    zawalMinutesExact,
    zawalMinutesRounded,
    duhaStartMinutes,
    duhaEndVsAdjustedDhuhrMinutes,
    duhaEndVsRawZawalMinutes,
    duhaBestMinutes,
  };
}

export function calculateLibyaPrayersBreakdownForDate(
  cityId: string,
  year: number,
  month: number,
  day: number
): PrayerCalculationBreakdown {
  const city = getLibyanCityById(cityId);
  return evaluatePrayersBreakdownCore(year, month, day, city);
}

const prayersForDateCache = new Map<string, Record<PrayerId, number>>();

/**
 * يحسب مواقيت الصلاة الستة بدقة فلكية متكررة (تقييم ميل الشمس ومعادلة الزمن
 * عند التوقيت العالمي الفعلي لكل صلاة) مع تطبيق زوايا ودقائق احتياط الهيئة العامة للأوقاف الليبية.
 * النتائج مخبأة حسب (المدينة + التاريخ) لتفادي إعادة الحساب المثلثي كل ثانية.
 */
function computePrayersForDate(
  year: number,
  month: number,
  day: number,
  city: LibyanCity
): Record<PrayerId, number> {
  const cacheKey = `${city.id}:${year}-${month}-${day}`;
  const cached = prayersForDateCache.get(cacheKey);
  if (cached) return cached;

  const { finalMinutes } = evaluatePrayersBreakdownCore(year, month, day, city);

  if (prayersForDateCache.size > 160) {
    prayersForDateCache.clear();
  }
  prayersForDateCache.set(cacheKey, finalMinutes);
  return finalMinutes;
}

export interface QiyamSchedule {
  city: LibyanCity;
  maghribMinutes: number;
  midnightMinutes: number;
  lastThirdStartMinutes: number;
  fajrMinutes: number;
  nightDurationMinutes: number;
  maghribLabel: string;
  midnightLabel: string;
  lastThirdLabel: string;
  fajrLabel: string;
  lastThirdHHMM: string;
  isCurrentlyLastThird: boolean;
  isCurrentlyNight: boolean;
  statusText: string;
  countdownText: string;
}

/**
 * يحسب توقيت الليلة الحالية لقيام الليل (المغرب، منتصف الليل، الثلث الأخير، الفجر)
 * بدقة فلكية وفق معايير الهيئة العامة للأوقاف الليبية (الفجر 19.5°، العشاء 17.5°) وتوقيت Africa/Tripoli (UTC+2).
 */
export function calculateLibyaQiyamSchedule(
  cityId: string,
  now: Date = new Date()
): QiyamSchedule {
  const city = getLibyanCityById(cityId);
  const parts = getLibyaDateParts(now);
  const nowMinutes = parts.hour * 60 + parts.minute;

  // Use the exact same Awqaf prayer calculation for full consistency across the app
  const todayPrayers = computePrayersForDate(parts.year, parts.month, parts.day, city);
  const isBeforeTodayFajr = nowMinutes < todayPrayers.fajr;

  let maghribMinutes = todayPrayers.maghrib;
  let fajrMinutes = todayPrayers.fajr;

  if (isBeforeTodayFajr) {
    const yesterday = new Date(now.getTime() - 86_400_000);
    const yParts = getLibyaDateParts(yesterday);
    maghribMinutes = computePrayersForDate(yParts.year, yParts.month, yParts.day, city).maghrib;
    fajrMinutes = todayPrayers.fajr;
  } else {
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const tParts = getLibyaDateParts(tomorrow);
    maghribMinutes = todayPrayers.maghrib;
    fajrMinutes = computePrayersForDate(tParts.year, tParts.month, tParts.day, city).fajr;
  }

  const nightDurationMinutes = fajrMinutes + 1440 - maghribMinutes;
  const midnightMinutes = (maghribMinutes + Math.round(nightDurationMinutes / 2)) % 1440;
  const lastThirdStartMinutes =
    (maghribMinutes + Math.round((nightDurationMinutes * 2) / 3)) % 1440;

  // Determine current night status
  const isCurrentlyNight = isBeforeTodayFajr || nowMinutes >= maghribMinutes;

  // Compare current time relative to night start (maghrib = 0)
  const relNow = isBeforeTodayFajr
    ? nowMinutes + 1440 - maghribMinutes
    : nowMinutes - maghribMinutes;
  const relLastThird = Math.round((nightDurationMinutes * 2) / 3);

  const isCurrentlyLastThird =
    isCurrentlyNight && relNow >= relLastThird && relNow < nightDurationMinutes;

  let statusText = '';
  let countdownText = '';

  const formatDelta = (mins: number) => {
    const safe = Math.max(0, Math.round(mins));
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    if (h === 0) return `${m} دقيقة`;
    if (m === 0) return `${h} ساعة`;
    return `${h} س و ${m} د`;
  };

  if (isCurrentlyLastThird) {
    const remainingToFajr = nightDurationMinutes - relNow;
    statusText = 'أنت الآن في وقت الثلث الأخير من الليل';
    countdownText = `متبقي على الفجر ${formatDelta(remainingToFajr)}`;
  } else if (isCurrentlyNight && relNow < relLastThird) {
    const untilLastThird = relLastThird - relNow;
    statusText = 'الليل قد بدأ — استعد لقيام الثلث الأخير';
    countdownText = `يبدأ الثلث الأخير بعد ${formatDelta(untilLastThird)}`;
  } else {
    // Daytime before Maghrib
    const untilLastThird = (lastThirdStartMinutes + 1440 - nowMinutes) % 1440;
    statusText = 'موعد الثلث الأخير لقيام الليل الليلة';
    countdownText = `يبدأ بعد ${formatDelta(untilLastThird)}`;
  }

  return {
    city,
    maghribMinutes,
    midnightMinutes,
    lastThirdStartMinutes,
    fajrMinutes,
    nightDurationMinutes,
    maghribLabel: formatMinutesTo12h(maghribMinutes),
    midnightLabel: formatMinutesTo12h(midnightMinutes),
    lastThirdLabel: formatMinutesTo12h(lastThirdStartMinutes),
    fajrLabel: formatMinutesTo12h(fajrMinutes),
    lastThirdHHMM: minutesToHHMM(lastThirdStartMinutes),
    isCurrentlyLastThird,
    isCurrentlyNight,
    statusText,
    countdownText,
  };
}

// --- Hijri Calendar & White Days (الأيام البيض: 13، 14، 15 هجري) ---

export interface HijriParts {
  day: number;
  month: number;
  year: number;
  monthNameAr: string;
}

const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

/**
 * Deterministic tabular Islamic (Kuwaiti) calendar fallback for Gregorian (Y, M, D).
 * Used when Intl.DateTimeFormat islamic-umalqura is unavailable or returns invalid parts.
 */
export function gregorianToTabularHijri(year: number, month: number, day: number): HijriParts {
  let y = Math.trunc(year);
  let m = Math.trunc(month);
  const d = Math.trunc(day);

  const a = Math.floor((14 - m) / 12);
  y = y + 4800 - a;
  m = m + 12 * a - 3;
  const jd =
    d +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;

  const l0 = jd - 1948440 + 10632;
  const n = Math.floor((l0 - 1) / 10631);
  const l1 = l0 - 10631 * n + 354;
  const j =
    Math.floor((10985 - l1) / 5316) * Math.floor((50 * l1) / 17719) +
    Math.floor(l1 / 5670) * Math.floor((43 * l1) / 15238);
  const l2 =
    l1 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l2) / 709);
  const hDay = l2 - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  const monthNameAr = HIJRI_MONTHS_AR[(hMonth - 1 + 12) % 12] ?? HIJRI_MONTHS_AR[0];

  return {
    day: hDay,
    month: hMonth,
    year: hYear,
    monthNameAr,
  };
}

function getTabularHijriFallback(date: Date): HijriParts {
  const safeMs = Number.isFinite(date.getTime()) ? date.getTime() : Date.now();
  const libyaWallClock = new Date(safeMs + LIBYA_AWQAF_CONFIG.utcOffsetHours * 3_600_000);
  return gregorianToTabularHijri(
    libyaWallClock.getUTCFullYear(),
    libyaWallClock.getUTCMonth() + 1,
    libyaWallClock.getUTCDate()
  );
}

export function getLibyaHijriParts(date: Date = new Date()): HijriParts {
  const safeDate = Number.isFinite(date.getTime()) ? date : new Date();
  const numFmt = getHijriNumFormatter();
  if (!numFmt) {
    return getTabularHijriFallback(safeDate);
  }
  try {
    const parts = numFmt.formatToParts(safeDate);
    const dayRaw = parts.find((p) => p.type === 'day')?.value;
    const monthRaw = parts.find((p) => p.type === 'month')?.value;
    const yearRaw = parts.find((p) => p.type === 'year')?.value;

    const day = Number(dayRaw);
    const month = Number(monthRaw);
    const year = Number(yearRaw);

    const isValidRange =
      Number.isFinite(day) &&
      Number.isFinite(month) &&
      Number.isFinite(year) &&
      day >= 1 &&
      day <= 30 &&
      month >= 1 &&
      month <= 12 &&
      year >= 1300;

    if (!isValidRange) {
      return getTabularHijriFallback(safeDate);
    }

    let monthNameAr = HIJRI_MONTHS_AR[(month - 1 + 12) % 12] ?? '';
    const monthFmt = getHijriMonthFormatter();
    if (monthFmt) {
      try {
        const arMonth = monthFmt.format(safeDate);
        if (arMonth) monthNameAr = arMonth;
      } catch {
        // keep fallback Arabic month name
      }
    }

    return { day, month, year, monthNameAr };
  } catch {
    return getTabularHijriFallback(safeDate);
  }
}

export interface WhiteDayEntry {
  hijriDay: number;
  hijriMonth: number;
  hijriMonthName: string;
  hijriYear: number;
  gregorianLabel: string;
  weekdayAr: string;
  dateKey: string;
  isToday: boolean;
}

export interface WhiteDaysInfo {
  todayHijri: HijriParts;
  isTodayWhiteDay: boolean;
  isTodayEveOfWhiteDays: boolean; // 12th Hijri — night before fasting
  daysUntilNextWhiteDay: number; // 0 if currently in white days
  monthNameAr: string;
  hijriYear: number;
  days: WhiteDayEntry[];
  headline: string;
  subtext: string;
}

export function getLibyaWhiteDaysInfo(now: Date = new Date()): WhiteDaysInfo {
  const todayParts = getLibyaDateParts(now);
  const todayHijri = getLibyaHijriParts(now);
  const isTodayWhiteDay =
    todayHijri.day === 13 || todayHijri.day === 14 || todayHijri.day === 15;
  const isTodayEveOfWhiteDays = todayHijri.day === 12;

  // Build midday UTC anchor for today's Libya date to scan cleanly without DST/offset drift
  const baseMiddayUtc = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day, 10, 0, 0);

  // If today is 13, 14, or 15, scan from -2 days so all 3 days of the current month appear;
  // otherwise scan from 0 to +34 days to capture the next 13, 14, 15.
  const startOffset = isTodayWhiteDay ? -(todayHijri.day - 13) : 0;
  const found: WhiteDayEntry[] = [];
  let firstUpcomingOffset = -1;

  for (let offset = startOffset; offset <= 35 && found.length < 3; offset++) {
    const probe = new Date(baseMiddayUtc + offset * 86_400_000);
    const h = getLibyaHijriParts(probe);
    if (h.day === 13 || h.day === 14 || h.day === 15) {
      // Ensure all 3 entries belong to the same Hijri month & year as the first found entry
      if (
        found.length > 0 &&
        (h.month !== found[0].hijriMonth || h.year !== found[0].hijriYear)
      ) {
        break;
      }
      if (found.length === 0 && offset >= 0) {
        firstUpcomingOffset = offset;
      }
      const pParts = getLibyaDateParts(probe);
      let gregorianLabel = pParts.dateKey;
      let weekdayAr = '';
      const shortGregFmt = getShortGregFormatter();
      const weekdayFmt = getWeekdayFormatter();
      if (shortGregFmt) {
        try {
          gregorianLabel = shortGregFmt.format(probe);
        } catch {
          // keep fallback
        }
      }
      if (weekdayFmt) {
        try {
          weekdayAr = weekdayFmt.format(probe);
        } catch {
          // keep fallback
        }
      }

      found.push({
        hijriDay: h.day,
        hijriMonth: h.month,
        hijriMonthName: h.monthNameAr,
        hijriYear: h.year,
        gregorianLabel,
        weekdayAr,
        dateKey: pParts.dateKey,
        isToday: pParts.dateKey === todayParts.dateKey,
      });
    }
  }

  const daysUntilNextWhiteDay = isTodayWhiteDay
    ? 0
    : firstUpcomingOffset >= 0
    ? firstUpcomingOffset
    : Math.max(1, 13 - todayHijri.day);

  const targetMonth = found[0]?.hijriMonthName ?? todayHijri.monthNameAr;
  const targetYear = found[0]?.hijriYear ?? todayHijri.year;

  let headline = '';
  let subtext = '';

  if (isTodayWhiteDay) {
    const dayOrdinal =
      todayHijri.day === 13
        ? 'اليوم الأول من الأيام البيض (13)'
        : todayHijri.day === 14
        ? 'اليوم الثاني من الأيام البيض (14)'
        : 'اليوم الثالث من الأيام البيض (15)';
    headline = dayOrdinal;
    subtext = `صيام ثلاثة أيام من كل شهر كصيام الدهر — ${targetMonth} ${targetYear} هـ`;
  } else if (isTodayEveOfWhiteDays) {
    headline = 'غداً أول الأيام البيض';
    subtext = `تذكّر تبييت نية الصيام الليلة لأيام 13 و14 و15 من ${targetMonth}`;
  } else {
    headline =
      daysUntilNextWhiteDay === 1
        ? 'غداً تبدأ الأيام البيض'
        : daysUntilNextWhiteDay === 2
        ? 'تبقّى يومان على الأيام البيض'
        : daysUntilNextWhiteDay <= 10
        ? `تبقّى ${daysUntilNextWhiteDay} أيام على الأيام البيض`
        : `تبقّى ${daysUntilNextWhiteDay} يوماً على الأيام البيض`;
    subtext = `أيام 13 و14 و15 من شهر ${targetMonth} ${targetYear} هـ`;
  }

  return {
    todayHijri,
    isTodayWhiteDay,
    isTodayEveOfWhiteDays,
    daysUntilNextWhiteDay,
    monthNameAr: targetMonth,
    hijriYear: targetYear,
    days: found,
    headline,
    subtext,
  };
}

// --- Full 6 Daily Prayer Times for Libya (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) ---

export interface PrayerTimeEntry {
  id: PrayerId;
  name: string;
  minutes: number;
  time12h: string;
  timeHHMM: string;
  isNext: boolean;
}

export interface DailyPrayersSchedule {
  city: LibyanCity;
  prayers: PrayerTimeEntry[];
  nextPrayer: PrayerTimeEntry;
  nextPrayerIsTomorrow: boolean;
  countdownHHMMSS: string;
  countdownHours: number;
  countdownMinutes: number;
  countdownSeconds: number;
}

export function calculateLibyaDailyPrayers(
  cityId: string,
  now: Date = new Date()
): DailyPrayersSchedule {
  const city = getLibyanCityById(cityId);
  const parts = getLibyaDateParts(now);
  const nowTotalSeconds = parts.hour * 3600 + parts.minute * 60 + parts.second;

  const todayMap = computePrayersForDate(parts.year, parts.month, parts.day, city);
  const isFriday = getLibyaWeekdayIndex(now) === 5;
  const orderedMeta: { id: PrayerId; name: string }[] = [
    { id: 'fajr', name: 'الفجر' },
    { id: 'sunrise', name: 'الشروق' },
    { id: 'dhuhr', name: isFriday ? 'صلاة الجمعة' : 'الظهر' },
    { id: 'asr', name: 'العصر' },
    { id: 'maghrib', name: 'المغرب' },
    { id: 'isha', name: 'العشاء' },
  ];

  let nextId: PrayerId | null = null;
  let diffSeconds = 0;
  let nextPrayerIsTomorrow = false;

  for (const item of orderedMeta) {
    const targetSec = todayMap[item.id] * 60;
    if (targetSec > nowTotalSeconds) {
      nextId = item.id;
      diffSeconds = targetSec - nowTotalSeconds;
      break;
    }
  }

  let tomorrowFajrMinutes = todayMap.fajr;
  if (!nextId) {
    nextId = 'fajr';
    nextPrayerIsTomorrow = true;
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const tParts = getLibyaDateParts(tomorrow);
    tomorrowFajrMinutes = computePrayersForDate(tParts.year, tParts.month, tParts.day, city).fajr;
    diffSeconds = tomorrowFajrMinutes * 60 + 86400 - nowTotalSeconds;
  }

  const prayers: PrayerTimeEntry[] = orderedMeta.map((item) => {
    const mins = todayMap[item.id];
    return {
      id: item.id,
      name: item.name,
      minutes: mins,
      time12h: formatMinutesTo12h(mins),
      timeHHMM: minutesToHHMM(mins),
      isNext: item.id === nextId,
    };
  });

  const nextPrayer =
    nextPrayerIsTomorrow
      ? {
          id: 'fajr' as PrayerId,
          name: 'الفجر',
          minutes: tomorrowFajrMinutes,
          time12h: formatMinutesTo12h(tomorrowFajrMinutes),
          timeHHMM: minutesToHHMM(tomorrowFajrMinutes),
          isNext: true,
        }
      : prayers.find((p) => p.id === nextId) ?? prayers[0];

  const safeDiff = Math.max(0, Math.floor(diffSeconds));
  const countdownHours = Math.floor(safeDiff / 3600);
  const countdownMinutes = Math.floor((safeDiff % 3600) / 60);
  const countdownSeconds = safeDiff % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    city,
    prayers,
    nextPrayer,
    nextPrayerIsTomorrow,
    countdownHHMMSS: `${pad(countdownHours)}:${pad(countdownMinutes)}:${pad(countdownSeconds)}`,
    countdownHours,
    countdownMinutes,
    countdownSeconds,
  };
}

// --- Live Duha Prayer Timer (صلاة الضحى: بعد الشروق بـ 15 دقيقة إلى ما قبل الظهر بـ 10 دقائق) ---

export type DuhaPhase = 'upcoming_today' | 'active' | 'upcoming_tomorrow';

export interface DuhaSchedule {
  city: LibyanCity;
  phase: DuhaPhase;
  isCurrentlyDuha: boolean;
  startMinutes: number;
  bestMinutes: number;
  endMinutes: number;
  startLabel: string;
  bestLabel: string;
  endLabel: string;
  startHHMM: string;
  bestHHMM: string;
  endHHMM: string;
  countdownHHMMSS: string;
  countdownCaption: string;
  statusText: string;
  progressPercent: number; // 0..100 during active Duha window
}

const DUHA_AFTER_SUNRISE_MINUTES = LIBYA_AWQAF_CONFIG.duhaAfterSunriseMinutes; // ارتفاع الشمس قيد رمح
const DUHA_BEFORE_DHUHR_MINUTES = LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes; // قبيل وقت الاستواء والزوال

/**
 * يحسب مؤقت صلاة الضحى الحي بالثانية لمدن ليبيا:
 * يبدأ بعد الشروق بـ 15 دقيقة، وأفضل وقته (صلاة الأوابين) في منتصف النهار الأول،
 * وينتهي قبل صلاة الظهر بـ 10 دقائق.
 */
export function calculateLibyaDuhaSchedule(
  cityId: string,
  now: Date = new Date()
): DuhaSchedule {
  const city = getLibyanCityById(cityId);
  const parts = getLibyaDateParts(now);
  const nowTotalSeconds = parts.hour * 3600 + parts.minute * 60 + parts.second;

  const todayPrayers = computePrayersForDate(parts.year, parts.month, parts.day, city);
  const startMinutes = todayPrayers.sunrise + DUHA_AFTER_SUNRISE_MINUTES;
  const endMinutes = Math.max(startMinutes + 30, todayPrayers.dhuhr - DUHA_BEFORE_DHUHR_MINUTES);
  const bestMinutes = Math.round((startMinutes + endMinutes) / 2);

  const startSec = startMinutes * 60;
  const endSec = endMinutes * 60;

  let phase: DuhaPhase = 'upcoming_today';
  let diffSeconds = 0;
  let progressPercent = 0;
  let statusText = '';
  let countdownCaption = '';

  if (nowTotalSeconds < startSec) {
    phase = 'upcoming_today';
    diffSeconds = startSec - nowTotalSeconds;
    statusText = 'استعد لصلاة الضحى اليوم';
    countdownCaption = 'يبدأ وقت صلاة الضحى بعد';
  } else if (nowTotalSeconds >= startSec && nowTotalSeconds < endSec) {
    phase = 'active';
    diffSeconds = endSec - nowTotalSeconds;
    const totalWindowSec = Math.max(1, endSec - startSec);
    progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((nowTotalSeconds - startSec) / totalWindowSec) * 100))
    );
    statusText = 'أنت الآن في وقت صلاة الضحى';
    countdownCaption = 'الوقت المتبقي على انتهاء الضحى';
  } else {
    phase = 'upcoming_tomorrow';
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const tParts = getLibyaDateParts(tomorrow);
    const tomorrowPrayers = computePrayersForDate(tParts.year, tParts.month, tParts.day, city);
    const tomorrowStartSec = (tomorrowPrayers.sunrise + DUHA_AFTER_SUNRISE_MINUTES) * 60;
    diffSeconds = tomorrowStartSec + 86400 - nowTotalSeconds;
    statusText = 'انتهى وقت صلاة الضحى اليوم';
    countdownCaption = 'يبدأ وقت ضحى الغد بعد';
  }

  const safeDiff = Math.max(0, Math.floor(diffSeconds));
  const h = Math.floor(safeDiff / 3600);
  const m = Math.floor((safeDiff % 3600) / 60);
  const s = safeDiff % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    city,
    phase,
    isCurrentlyDuha: phase === 'active',
    startMinutes,
    bestMinutes,
    endMinutes,
    startLabel: formatMinutesTo12h(startMinutes),
    bestLabel: formatMinutesTo12h(bestMinutes),
    endLabel: formatMinutesTo12h(endMinutes),
    startHHMM: minutesToHHMM(startMinutes),
    bestHHMM: minutesToHHMM(bestMinutes),
    endHHMM: minutesToHHMM(endMinutes),
    countdownHHMMSS: `${pad(h)}:${pad(m)}:${pad(s)}`,
    countdownCaption,
    statusText,
    progressPercent,
  };
}

// --- Qibla Direction & Distance to Kaaba (21.4225° N, 39.8262° E) ---

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

export interface QiblaResult {
  bearingDegrees: number; // 0..360 clockwise from True North
  distanceKm: number;
  cardinalAr: string;
  isAtKaaba?: boolean;
}

export function calculateQiblaDirection(lat: number, lng: number): QiblaResult {
  if (Math.abs(lat - KAABA_LAT) < 1e-6 && Math.abs(lng - KAABA_LNG) < 1e-6) {
    return {
      bearingDegrees: 0,
      distanceKm: 0,
      cardinalAr: 'أنت عند الكعبة المشرفة',
      isAtKaaba: true,
    };
  }

  const phi1 = lat * DEG2RAD;
  const phi2 = KAABA_LAT * DEG2RAD;
  const deltaLambda = (KAABA_LNG - lng) * DEG2RAD;

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  const rawBearing = ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
  const roundedBearing = Math.round(rawBearing * 10) / 10;
  const bearingDegrees = roundedBearing >= 360 ? 0 : roundedBearing;

  // Haversine distance in km
  const dPhi = (KAABA_LAT - lat) * DEG2RAD;
  const rawA =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const a = Math.max(0, Math.min(1, rawA));
  const distanceKm = Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

  const directions = [
    'شمال',
    'شمال شرق',
    'شرق',
    'جنوب شرق',
    'جنوب',
    'جنوب غرب',
    'غرب',
    'شمال غرب',
  ];
  const cardinalAr = directions[Math.round(bearingDegrees / 45) % 8] ?? 'جنوب شرق';

  return {
    bearingDegrees,
    distanceKm,
    cardinalAr,
    isAtKaaba: false,
  };
}

// --- Time-of-Day Atmosphere Phase (Libya Astronomical Schedule) ---

export type TimeOfDayPhaseId = 'fajr' | 'sunrise' | 'day' | 'sunset' | 'night';

export interface TimeOfDayPhaseInfo {
  id: TimeOfDayPhaseId;
  labelAr: string;
  ambientCaptionAr: string;
}

export const TIME_OF_DAY_PHASES: TimeOfDayPhaseInfo[] = [
  { id: 'fajr', labelAr: 'الفجر', ambientCaptionAr: 'نسيم الفجر' },
  { id: 'sunrise', labelAr: 'الشروق', ambientCaptionAr: 'إشراقة الصباح' },
  { id: 'day', labelAr: 'النهار', ambientCaptionAr: 'صفاء النهار' },
  { id: 'sunset', labelAr: 'الغروب', ambientCaptionAr: 'سكينة الغروب' },
  { id: 'night', labelAr: 'الليل', ambientCaptionAr: 'هدوء الليل' },
];

export function getTimeOfDayPhaseInfo(id: TimeOfDayPhaseId): TimeOfDayPhaseInfo {
  return TIME_OF_DAY_PHASES.find((p) => p.id === id) ?? TIME_OF_DAY_PHASES[2];
}

/**
 * يحدّد المرحلة الزمنية الحالية للخلفية الجمالية بدقة وفق مواقيت الصلاة الليبية:
 * الفجر (الفجر → الشروق)، الشروق (الشروق → الضحى)، النهار (الضحى → قبيل الغروب)،
 * الغروب (قبيل المغرب → العشاء)، والليل (العشاء → الفجر).
 */
export function getLibyaTimeOfDayPhase(
  dailyPrayers: DailyPrayersSchedule,
  now: Date = new Date()
): TimeOfDayPhaseInfo {
  const parts = getLibyaDateParts(now);
  const nowMinutes = parts.hour * 60 + parts.minute;

  const findMins = (id: PrayerId, fallback: number) =>
    dailyPrayers.prayers.find((p) => p.id === id)?.minutes ?? fallback;

  const fajr = findMins('fajr', 5 * 60 + 15);
  const sunrise = findMins('sunrise', 6 * 60 + 45);
  const maghrib = findMins('maghrib', 18 * 60 + 15);
  const isha = findMins('isha', 19 * 60 + 45);

  const morningEnd = Math.min(sunrise + 150, maghrib - 120);
  const sunsetStart = Math.max(sunrise + 180, maghrib - 50);

  if (nowMinutes >= fajr && nowMinutes < sunrise) {
    return getTimeOfDayPhaseInfo('fajr');
  }
  if (nowMinutes >= sunrise && nowMinutes < morningEnd) {
    return getTimeOfDayPhaseInfo('sunrise');
  }
  if (nowMinutes >= morningEnd && nowMinutes < sunsetStart) {
    return getTimeOfDayPhaseInfo('day');
  }
  if (nowMinutes >= sunsetStart && nowMinutes < isha) {
    return getTimeOfDayPhaseInfo('sunset');
  }
  return getTimeOfDayPhaseInfo('night');
}


