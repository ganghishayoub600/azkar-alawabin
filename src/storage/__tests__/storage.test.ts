import { describe, expect, it } from 'vitest';
import {
  createBackupPayload,
  restoreBackupAtomically,
  serializeBackupJson,
} from '../backup';
import {
  migrateLegacyLocalStorage,
  type LegacyStorageReader,
} from '../migration';
import {
  createMemoryKeyValueAdapter,
  type KeyValueAdapter,
} from '../preferencesAdapter';
import {
  APP_STORAGE_KEYS,
  LEGACY_LOCAL_STORAGE_KEYS,
  MAX_BACKUP_BYTES,
} from '../storageKeys';
import type { PersistedAppState } from '../types';
import {
  getDefaultReminders,
  getDefaultSettings,
  getDefaultTasbeeh,
  validateBackupJson,
} from '../validators';

function createMemoryLegacyStorage(
  initial: Record<string, string> = {}
): LegacyStorageReader & { dump(): Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function makeSampleState(): PersistedAppState {
  const settings = {
    ...getDefaultSettings(true),
    accentColor: 'teal' as const,
    useArabicDigits: true,
    fontScalePercent: 120,
    sacredFont: 'scheherazade' as const,
    lineHeightScale: 2.5,
  };
  const reminders = {
    ...getDefaultReminders(),
    cityId: 'benghazi',
    notificationsEnabled: true,
    duhaEnabled: true,
    duhaMode: 'best' as const,
    qiyamEnabled: true,
    whiteDaysEnabled: true,
  };
  const daily = {
    dateKey: '2026-12-13',
    counts: {
      'dn-2-1': 1,
    },
  };
  const favorites = ['dn-2-morning', 'dn-3-evening'];
  const tasbeeh = {
    ...getDefaultTasbeeh('2026-12-13'),
    currentCount: 17,
    todayTotal: 50,
    lifetimeTotal: 1250,
    customFormulas: [
      {
        id: 'custom-1',
        text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
        virtue: 'كنز من كنوز الجنة.',
        defaultTarget: 33,
        isCustom: true,
      },
    ],
    selectedFormulaId: 'custom-1',
  };
  return { settings, reminders, daily, favorites, tasbeeh };
}

describe('Capacitor Preferences Migration (localStorage -> Preferences)', () => {
  it('migrates legacy v1.0.x keys safely: detect -> copy -> verify -> mark complete -> cleanup', async () => {
    const adapter = createMemoryKeyValueAdapter();
    const legacy = createMemoryLegacyStorage({
      [LEGACY_LOCAL_STORAGE_KEYS.settings]: JSON.stringify({
        theme: 'dark',
        accentColor: 'blue',
        fontScalePercent: 115,
      }),
      [LEGACY_LOCAL_STORAGE_KEYS.reminders]: JSON.stringify({
        cityId: 'sebha',
        notificationsEnabled: true,
      }),
      [LEGACY_LOCAL_STORAGE_KEYS.favorites]: JSON.stringify(['dn-2-morning', 'non-existent']),
      [LEGACY_LOCAL_STORAGE_KEYS.tasbeeh]: JSON.stringify({
        dateKey: '2026-12-13',
        lifetimeTotal: 440,
      }),
    });

    const res = await migrateLegacyLocalStorage(adapter, legacy);
    expect(res.status).toBe('migrated');
    expect(res.migratedKeys).toContain(APP_STORAGE_KEYS.settings);
    expect(res.migratedKeys).toContain(APP_STORAGE_KEYS.reminders);
    expect(res.migratedKeys).toContain(APP_STORAGE_KEYS.cityMeta);
    expect(res.migratedKeys).toContain(APP_STORAGE_KEYS.favorites);
    expect(res.migratedKeys).toContain(APP_STORAGE_KEYS.tasbeeh);

    expect(await adapter.get(APP_STORAGE_KEYS.migrationDone)).not.toBeNull();
    const cityMeta = JSON.parse((await adapter.get(APP_STORAGE_KEYS.cityMeta))!);
    expect(cityMeta.id).toBe('sebha');

    const favs = JSON.parse((await adapter.get(APP_STORAGE_KEYS.favorites))!);
    expect(favs).toEqual(['dn-2-morning']);

    // Old legacy keys removed ONLY after verified completion
    expect(legacy.dump()).toEqual({});

    // Re-running migration is a safe no-op
    const second = await migrateLegacyLocalStorage(adapter, legacy);
    expect(second.status).toBe('already_migrated');
  });

  it('does NOT overwrite existing Preferences data and does NOT delete legacy keys if verification fails', async () => {
    const base = createMemoryKeyValueAdapter({
      [APP_STORAGE_KEYS.favorites]: JSON.stringify(['ts-6-istighfar-tawbah']),
    });
    let wroteSettings = false;
    const corruptReadAdapter: KeyValueAdapter = {
      get: async (key) => {
        if (key === APP_STORAGE_KEYS.settings && wroteSettings) {
          return '{"corrupted":true}';
        }
        return base.get(key);
      },
      set: async (key, val) => {
        if (key === APP_STORAGE_KEYS.settings) {
          wroteSettings = true;
        }
        return base.set(key, val);
      },
      remove: (key) => base.remove(key),
      keys: () => base.keys(),
    };

    const legacy = createMemoryLegacyStorage({
      [LEGACY_LOCAL_STORAGE_KEYS.settings]: JSON.stringify({ theme: 'dark' }),
      [LEGACY_LOCAL_STORAGE_KEYS.favorites]: JSON.stringify(['dn-2-morning']),
    });

    const res = await migrateLegacyLocalStorage(corruptReadAdapter, legacy);
    expect(res.status).toBe('failed');
    expect(await base.get(APP_STORAGE_KEYS.migrationDone)).toBeNull();
    // Legacy data MUST remain intact on failure
    expect(legacy.getItem(LEGACY_LOCAL_STORAGE_KEYS.settings)).not.toBeNull();
    // Existing Preferences favorites MUST NOT be overwritten
    expect(JSON.parse((await base.get(APP_STORAGE_KEYS.favorites))!)).toEqual([
      'ts-6-istighfar-tawbah',
    ]);
  });
});

describe('JSON Backup Validation & Atomic Restore', () => {
  it('validates a complete backup v1 round-trip cleanly', () => {
    const sample = makeSampleState();
    const json = serializeBackupJson(sample, new Date('2026-12-13T12:00:00Z'));
    const validation = validateBackupJson(json);

    expect(validation.valid).toBe(true);
    if (!validation.valid) return;
    expect(validation.payload.appId).toBe('com.azkar.alawabin');
    expect(validation.payload.schemaVersion).toBe(1);
    expect(validation.sanitizedState.reminders.cityId).toBe('benghazi');
    expect(validation.sanitizedState.settings.accentColor).toBe('teal');
    expect(validation.sanitizedState.favorites).toEqual(['dn-2-morning', 'dn-3-evening']);
    expect(validation.sanitizedState.tasbeeh.lifetimeTotal).toBe(1250);
  });

  it('rejects oversized, malformed, incompatible, missing-section, or out-of-range backups', () => {
    expect(validateBackupJson('').valid).toBe(false);
    expect(validateBackupJson('{not json').valid).toBe(false);
    expect(validateBackupJson('[]').valid).toBe(false);
    expect(validateBackupJson('x'.repeat(MAX_BACKUP_BYTES + 10)).valid).toBe(false);

    const sample = makeSampleState();
    const baseObj = createBackupPayload(sample);

    // Wrong appId & schemaVersion
    expect(
      validateBackupJson(JSON.stringify({ ...baseObj, appId: 'other.app' })).valid
    ).toBe(false);
    expect(
      validateBackupJson(JSON.stringify({ ...baseObj, schemaVersion: 99 })).valid
    ).toBe(false);

    // Missing required section
    const missingFavs = structuredClone(baseObj);
    delete (missingFavs.data as unknown as Record<string, unknown>).favorites;
    expect(validateBackupJson(JSON.stringify(missingFavs)).valid).toBe(false);

    // Out-of-range fontScalePercent
    const badFont = structuredClone(baseObj);
    badFont.data.settings.fontScalePercent = 300;
    expect(validateBackupJson(JSON.stringify(badFont)).valid).toBe(false);

    // Invalid cityId
    const badCity = structuredClone(baseObj);
    badCity.data.reminders.cityId = 'invalid_city';
    expect(validateBackupJson(JSON.stringify(badCity)).valid).toBe(false);

    // Out-of-range dhikr count
    const badDaily = structuredClone(baseObj);
    badDaily.data.daily.counts['dn-2-1'] = 999;
    expect(validateBackupJson(JSON.stringify(badDaily)).valid).toBe(false);

    // Unknown chapter in favorites
    const badFav = structuredClone(baseObj);
    badFav.data.favorites = ['unknown-chapter'];
    expect(validateBackupJson(JSON.stringify(badFav)).valid).toBe(false);
  });

  it('restores atomically on valid backup and leaves existing data untouched on invalid JSON', async () => {
    const adapter = createMemoryKeyValueAdapter({
      [APP_STORAGE_KEYS.settings]: JSON.stringify(getDefaultSettings(false)),
    });

    const badRestore = await restoreBackupAtomically('{"invalid":true}', adapter);
    expect(badRestore.ok).toBe(false);
    expect(JSON.parse((await adapter.get(APP_STORAGE_KEYS.settings))!).theme).toBe('light');

    const sample = makeSampleState();
    const json = serializeBackupJson(sample);
    const okRestore = await restoreBackupAtomically(json, adapter);
    expect(okRestore.ok).toBe(true);
    expect(JSON.parse((await adapter.get(APP_STORAGE_KEYS.settings))!).theme).toBe('dark');
    expect(JSON.parse((await adapter.get(APP_STORAGE_KEYS.cityMeta))!).id).toBe('benghazi');
  });

  it('rolls back ALL written keys automatically if a write error happens mid-restore', async () => {
    const initialSettings = JSON.stringify({ ...getDefaultSettings(false), accentColor: 'purple' });
    const adapter = createMemoryKeyValueAdapter({
      [APP_STORAGE_KEYS.settings]: initialSettings,
    });

    let setCounter = 0;
    const failingAdapter: KeyValueAdapter = {
      get: (k) => adapter.get(k),
      remove: (k) => adapter.remove(k),
      keys: () => adapter.keys(),
      set: async (k, v) => {
        setCounter += 1;
        // Fail partway through writing (3rd key) after settings & reminders were already overwritten
        if (setCounter === 3) {
          throw new Error('Simulated Android SharedPreferences write failure');
        }
        return adapter.set(k, v);
      },
    };

    const json = serializeBackupJson(makeSampleState());
    const result = await restoreBackupAtomically(json, failingAdapter);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.rolledBack).toBe(true);
    }
    // Verify pre-restore settings preserved & newly created keys removed on rollback
    expect(await adapter.get(APP_STORAGE_KEYS.settings)).toBe(initialSettings);
    expect(await adapter.get(APP_STORAGE_KEYS.reminders)).toBeNull();
    expect(await adapter.get(APP_STORAGE_KEYS.cityMeta)).toBeNull();
  });
});
