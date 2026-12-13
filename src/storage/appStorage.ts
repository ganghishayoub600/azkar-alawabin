import { getLibyaDateKey } from '../utils/libyaTime';
import { migrateLegacyLocalStorage } from './migration';
import {
  capacitorPreferencesAdapter,
  writeThemeVisualHint,
  type KeyValueAdapter,
} from './preferencesAdapter';
import { APP_STORAGE_KEYS } from './storageKeys';
import type {
  DailyProgressState,
  MigrationResult,
  PersistedAppState,
  ReminderSettings,
  TasbeehState,
  UserSettings,
} from './types';
import {
  buildCityMeta,
  enrichCustomRemindersWithTitles,
  sanitizeDailyProgress,
  sanitizeFavorites,
  sanitizeReminders,
  sanitizeSettings,
  sanitizeTasbeeh,
} from './validators';

function parseStoredJson(raw: string | null): unknown {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export async function initializeAppStorage(
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<{ state: PersistedAppState; migration: MigrationResult }> {
  const migration = await migrateLegacyLocalStorage(adapter);

  const [rawSettings, rawReminders, rawDaily, rawFavorites, rawTasbeeh] =
    await Promise.all([
      adapter.get(APP_STORAGE_KEYS.settings),
      adapter.get(APP_STORAGE_KEYS.reminders),
      adapter.get(APP_STORAGE_KEYS.daily),
      adapter.get(APP_STORAGE_KEYS.favorites),
      adapter.get(APP_STORAGE_KEYS.tasbeeh),
    ]);

  const prefersDark =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const today = getLibyaDateKey();

  const state: PersistedAppState = {
    settings: sanitizeSettings(parseStoredJson(rawSettings), prefersDark),
    reminders: sanitizeReminders(parseStoredJson(rawReminders)),
    daily: sanitizeDailyProgress(parseStoredJson(rawDaily), today),
    favorites: sanitizeFavorites(parseStoredJson(rawFavorites)),
    tasbeeh: sanitizeTasbeeh(parseStoredJson(rawTasbeeh), today),
  };

  // Ensure city metadata and enriched reminders exist in Preferences for native background workers
  try {
    await Promise.all([
      adapter.set(
        APP_STORAGE_KEYS.cityMeta,
        JSON.stringify(buildCityMeta(state.reminders.cityId))
      ),
      rawReminders === null
        ? adapter.set(
            APP_STORAGE_KEYS.reminders,
            JSON.stringify(state.reminders)
          )
        : Promise.resolve(),
    ]);
  } catch {
    // Non-fatal init sync
  }

  writeThemeVisualHint(state.settings);

  return { state, migration };
}

export async function persistSettings(
  settings: UserSettings,
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<void> {
  writeThemeVisualHint(settings);
  await adapter.set(APP_STORAGE_KEYS.settings, JSON.stringify(settings));
}

export async function persistReminders(
  reminders: ReminderSettings,
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<void> {
  const enriched: ReminderSettings = {
    ...reminders,
    customAdhkarReminders: enrichCustomRemindersWithTitles(
      reminders.customAdhkarReminders
    ),
  };
  await Promise.all([
    adapter.set(APP_STORAGE_KEYS.reminders, JSON.stringify(enriched)),
    adapter.set(
      APP_STORAGE_KEYS.cityMeta,
      JSON.stringify(buildCityMeta(enriched.cityId))
    ),
  ]);
}

export async function persistDailyProgress(
  daily: DailyProgressState,
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<void> {
  await adapter.set(APP_STORAGE_KEYS.daily, JSON.stringify(daily));
}

export async function persistFavorites(
  favorites: string[],
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<void> {
  await adapter.set(APP_STORAGE_KEYS.favorites, JSON.stringify(favorites));
}

export async function persistTasbeeh(
  tasbeeh: TasbeehState,
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<void> {
  await adapter.set(APP_STORAGE_KEYS.tasbeeh, JSON.stringify(tasbeeh));
}
