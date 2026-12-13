export const APP_ID = 'com.azkar.alawabin';
export const APP_VERSION = '1.1.0-rc';
export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 512 * 1024; // 512 KB

/**
 * Primary storage keys inside Capacitor Preferences
 * (Android SharedPreferences group: "CapacitorStorage").
 * Keys and JSON shapes are kept clean and documented so native Java
 * components (WorkManager / BroadcastReceiver) can read them directly.
 */
export const APP_STORAGE_KEYS = {
  settings: 'azkar_settings_v1',
  reminders: 'azkar_reminders_v1',
  cityMeta: 'azkar_city_meta_v1',
  daily: 'azkar_daily_v1',
  favorites: 'azkar_favorites_v1',
  tasbeeh: 'azkar_tasbeeh_v1',
  migrationDone: 'azkar_storage_migrated_v1',
} as const;

/**
 * Legacy v1.0.x WebView localStorage keys retained read-only for safe
 * one-time migration into Capacitor Preferences.
 */
export const LEGACY_LOCAL_STORAGE_KEYS = {
  settings: 'sakinah_adhkar_settings_v1',
  reminders: 'sakinah_adhkar_reminders_v2',
  daily: 'sakinah_hisn_daily_v2',
  favorites: 'sakinah_hisn_favorites_v2',
  tasbeeh: 'sakinah_adhkar_tasbeeh_v1',
  firedAlarms: 'sakinah_adhkar_fired_alarms_v2',
} as const;

/**
 * Lightweight ONE-WAY visual hint in localStorage used strictly by index.html
 * before React hydration to prevent dark/accent FOUC. Never treated as source of truth.
 */
export const THEME_HINT_LOCAL_KEY = 'azkar_theme_hint';
