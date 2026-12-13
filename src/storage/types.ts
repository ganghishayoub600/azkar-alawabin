import type { TasbeehFormula } from '../data/azkarData';
import type { PrayerId } from '../utils/libyaTime';
import type { AccentColorId, SacredFontId } from '../utils/themeAndDigits';

export type ThemeMode = 'light' | 'dark';
export type QiyamAlarmMode = 'last_third' | 'before_fajr_60' | 'before_fajr_30' | 'custom';
export type DuhaAlarmMode = 'start' | 'best' | 'before_end_30' | 'custom';

export interface UserSettings {
  theme: ThemeMode;
  accentColor: AccentColorId;
  useArabicDigits: boolean;
  digitsDefaultVersion?: number;
  fontScalePercent: number; // 80 to 160
  sacredFont: SacredFontId; // 'amiri' | 'scheherazade'
  lineHeightScale: number; // 1.7 to 2.9
  hapticsEnabled: boolean;
  feedbackMuted: boolean;
  autoScrollNext: boolean;
}

export interface CustomAdhkarReminder {
  id: string;
  chapterId: string;
  chapterTitle?: string;
  timeHHMM: string; // "HH:MM" in 24h Libya time
  enabled: boolean;
  note?: string;
}

export interface ReminderSettings {
  cityId: string;
  notificationsEnabled: boolean;
  prayerAlerts: Record<PrayerId, boolean>;
  duhaEnabled: boolean;
  duhaMode: DuhaAlarmMode;
  duhaCustomTime: string;
  qiyamEnabled: boolean;
  qiyamMode: QiyamAlarmMode;
  qiyamCustomTime: string;
  whiteDaysEnabled: boolean;
  whiteDaysNotifyEve: boolean;
  whiteDaysNotifyDays: boolean;
  whiteDaysEveTime: string;
  whiteDaysMorningTime: string;
  monThuFastingEnabled: boolean;
  fridayDuaEnabled: boolean;
  fridayDuaMinutesBeforeMaghrib: number; // 15 | 30 | 45 | 60
  fridayKahfEnabled: boolean;
  fridayKahfTime: string; // default "11:00"
  customAdhkarReminders: CustomAdhkarReminder[];
  soundEnabled: boolean;
}

export interface ActiveAlarm {
  kind:
    | 'prayer'
    | 'duha'
    | 'qiyam'
    | 'white_days'
    | 'custom_dhikr'
    | 'mon_thu_fasting'
    | 'friday_dua'
    | 'friday_kahf';
  title: string;
  body: string;
  timeLabel: string;
  chapterId?: string;
  isTest?: boolean;
}

export interface DailyProgressState {
  dateKey: string;
  counts: Record<string, number>;
}

export interface TasbeehState {
  dateKey: string;
  selectedFormulaId: string;
  currentCount: number;
  target: number; // 33 | 100 | 0 (infinity)
  todayTotal: number;
  lifetimeTotal: number;
  customFormulas: TasbeehFormula[];
}

export interface CityMetaSnapshot {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface PersistedAppState {
  settings: UserSettings;
  reminders: ReminderSettings;
  daily: DailyProgressState;
  favorites: string[];
  tasbeeh: TasbeehState;
}

export interface ThemeVisualHint {
  theme: ThemeMode;
  accentColor: AccentColorId;
  sacredFont: SacredFontId;
  lineHeightScale: number;
}

export interface BackupPayloadV1 {
  appId: 'com.azkar.alawabin';
  schemaVersion: 1;
  appVersion: string;
  createdAt: string;
  data: PersistedAppState;
}

export type BackupValidationResult =
  | {
      valid: true;
      payload: BackupPayloadV1;
      sanitizedState: PersistedAppState;
    }
  | {
      valid: false;
      errors: string[];
    };

export type AtomicRestoreResult =
  | {
      ok: true;
      state: PersistedAppState;
      meta: {
        createdAt: string;
        appVersion: string;
        schemaVersion: number;
      };
    }
  | {
      ok: false;
      errors: string[];
      rolledBack?: boolean;
    };

export interface MigrationResult {
  status: 'already_migrated' | 'nothing_to_migrate' | 'migrated' | 'failed';
  migratedKeys: string[];
  error?: string;
}
