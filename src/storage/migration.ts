import { writeThemeVisualHint, type KeyValueAdapter } from './preferencesAdapter';
import {
  APP_STORAGE_KEYS,
  LEGACY_LOCAL_STORAGE_KEYS,
} from './storageKeys';
import type { MigrationResult, UserSettings } from './types';
import {
  buildCityMeta,
  sanitizeDailyProgress,
  sanitizeFavorites,
  sanitizeReminders,
  sanitizeSettings,
  sanitizeTasbeeh,
} from './validators';

export type LegacyStorageReader = Pick<Storage, 'getItem' | 'removeItem'>;

interface MigrationRecord {
  version: number;
  migratedAt: string;
  fromLegacyKeys: string[];
}

function getDefaultLegacySource(): LegacyStorageReader | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Safely migrates legacy v1.0.x localStorage keys into Capacitor Preferences using the strict sequence:
 * 1. Detect (check migration marker + inspect legacy keys)
 * 2. Copy & sanitize (without overwriting any existing Preferences values)
 * 3. Verify integrity (read back every copied value and confirm exact match)
 * 4. Mark complete (persist migration marker, verify it, ONLY then remove old data keys)
 */
export async function migrateLegacyLocalStorage(
  adapter: KeyValueAdapter,
  legacySource: LegacyStorageReader | null = getDefaultLegacySource()
): Promise<MigrationResult> {
  try {
    // 1. Detect: already migrated?
    const existingMarker = await adapter.get(APP_STORAGE_KEYS.migrationDone);
    if (existingMarker !== null) {
      return { status: 'already_migrated', migratedKeys: [] };
    }

    if (!legacySource) {
      const emptyMarker: MigrationRecord = {
        version: 1,
        migratedAt: new Date().toISOString(),
        fromLegacyKeys: [],
      };
      await adapter.set(APP_STORAGE_KEYS.migrationDone, JSON.stringify(emptyMarker));
      return { status: 'nothing_to_migrate', migratedKeys: [] };
    }

    const legacyMapping = [
      {
        name: 'settings',
        oldKey: LEGACY_LOCAL_STORAGE_KEYS.settings,
        newKey: APP_STORAGE_KEYS.settings,
        transform: (parsed: unknown) => sanitizeSettings(parsed),
      },
      {
        name: 'reminders',
        oldKey: LEGACY_LOCAL_STORAGE_KEYS.reminders,
        newKey: APP_STORAGE_KEYS.reminders,
        transform: (parsed: unknown) => sanitizeReminders(parsed),
      },
      {
        name: 'daily',
        oldKey: LEGACY_LOCAL_STORAGE_KEYS.daily,
        newKey: APP_STORAGE_KEYS.daily,
        transform: (parsed: unknown) => sanitizeDailyProgress(parsed),
      },
      {
        name: 'favorites',
        oldKey: LEGACY_LOCAL_STORAGE_KEYS.favorites,
        newKey: APP_STORAGE_KEYS.favorites,
        transform: (parsed: unknown) => sanitizeFavorites(parsed),
      },
      {
        name: 'tasbeeh',
        oldKey: LEGACY_LOCAL_STORAGE_KEYS.tasbeeh,
        newKey: APP_STORAGE_KEYS.tasbeeh,
        transform: (parsed: unknown) => sanitizeTasbeeh(parsed),
      },
    ] as const;

    const stagedWrites: Array<{ oldKey: string; newKey: string; serialized: string }> = [];
    let migratedSettings: UserSettings | null = null;
    let migratedCityId: string | null = null;

    for (const entry of legacyMapping) {
      const rawOld = legacySource.getItem(entry.oldKey);
      if (!rawOld) continue;

      let parsedOld: unknown;
      try {
        parsedOld = JSON.parse(rawOld);
      } catch {
        // Corrupt legacy entry: skip copying without failing healthy keys
        continue;
      }

      const existingTarget = await adapter.get(entry.newKey);
      if (existingTarget !== null) {
        continue;
      }

      const cleanValue = entry.transform(parsedOld);
      if (entry.name === 'settings') {
        migratedSettings = cleanValue as UserSettings;
      } else if (entry.name === 'reminders') {
        migratedCityId = (cleanValue as ReturnType<typeof sanitizeReminders>).cityId;
      }

      stagedWrites.push({
        oldKey: entry.oldKey,
        newKey: entry.newKey,
        serialized: JSON.stringify(cleanValue),
      });
    }

    if (migratedCityId) {
      const existingCityMeta = await adapter.get(APP_STORAGE_KEYS.cityMeta);
      if (existingCityMeta === null) {
        stagedWrites.push({
          oldKey: '',
          newKey: APP_STORAGE_KEYS.cityMeta,
          serialized: JSON.stringify(buildCityMeta(migratedCityId)),
        });
      }
    }

    if (stagedWrites.length === 0) {
      const marker: MigrationRecord = {
        version: 1,
        migratedAt: new Date().toISOString(),
        fromLegacyKeys: [],
      };
      const markerJson = JSON.stringify(marker);
      await adapter.set(APP_STORAGE_KEYS.migrationDone, markerJson);
      return { status: 'nothing_to_migrate', migratedKeys: [] };
    }

    // 2. Copy all staged entries
    for (const item of stagedWrites) {
      await adapter.set(item.newKey, item.serialized);
    }

    // 3. Verify integrity of EVERY written key via immediate read-back
    for (const item of stagedWrites) {
      const readBack = await adapter.get(item.newKey);
      if (readBack !== item.serialized) {
        return {
          status: 'failed',
          migratedKeys: [],
          error: `Integrity verification mismatch for key: ${item.newKey}`,
        };
      }
      // Verify JSON parses cleanly as well
      JSON.parse(readBack);
    }

    // 4. Mark complete BEFORE cleaning up any old localStorage keys
    const migratedOldKeys = stagedWrites.map((s) => s.oldKey).filter(Boolean);
    const completionRecord: MigrationRecord = {
      version: 1,
      migratedAt: new Date().toISOString(),
      fromLegacyKeys: migratedOldKeys,
    };
    const completionJson = JSON.stringify(completionRecord);
    await adapter.set(APP_STORAGE_KEYS.migrationDone, completionJson);
    const markerReadBack = await adapter.get(APP_STORAGE_KEYS.migrationDone);
    if (markerReadBack !== completionJson) {
      return {
        status: 'failed',
        migratedKeys: [],
        error: 'Failed to verify persistence of migration completion marker.',
      };
    }

    // Update one-way visual theme hint before deleting legacy settings key
    if (migratedSettings) {
      writeThemeVisualHint(migratedSettings);
    }

    // Only now safely clean up legacy localStorage keys
    for (const oldKey of [
      ...migratedOldKeys,
      LEGACY_LOCAL_STORAGE_KEYS.firedAlarms,
    ]) {
      try {
        legacySource.removeItem(oldKey);
      } catch {
        // Non-fatal cleanup error after confirmed migration
      }
    }

    return {
      status: 'migrated',
      migratedKeys: stagedWrites.map((s) => s.newKey),
    };
  } catch (err) {
    return {
      status: 'failed',
      migratedKeys: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
