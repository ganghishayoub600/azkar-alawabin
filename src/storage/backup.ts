import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { getLibyaDateKey } from '../utils/libyaTime';
import {
  capacitorPreferencesAdapter,
  writeThemeVisualHint,
  type KeyValueAdapter,
} from './preferencesAdapter';
import {
  APP_ID,
  APP_STORAGE_KEYS,
  APP_VERSION,
  BACKUP_SCHEMA_VERSION,
} from './storageKeys';
import type {
  AtomicRestoreResult,
  BackupPayloadV1,
  PersistedAppState,
} from './types';
import {
  buildCityMeta,
  enrichCustomRemindersWithTitles,
  validateBackupJson,
} from './validators';

export function createBackupPayload(
  state: PersistedAppState,
  now: Date = new Date()
): BackupPayloadV1 {
  const enrichedReminders = {
    ...state.reminders,
    customAdhkarReminders: enrichCustomRemindersWithTitles(
      state.reminders.customAdhkarReminders
    ),
  };

  return {
    appId: APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    createdAt: now.toISOString(),
    data: {
      settings: { ...state.settings },
      reminders: enrichedReminders,
      daily: {
        dateKey: state.daily.dateKey,
        counts: { ...state.daily.counts },
      },
      favorites: [...state.favorites],
      tasbeeh: {
        ...state.tasbeeh,
        customFormulas: state.tasbeeh.customFormulas.map((f) => ({ ...f })),
      },
    },
  };
}

export function serializeBackupJson(
  state: PersistedAppState,
  now: Date = new Date()
): string {
  return JSON.stringify(createBackupPayload(state, now), null, 2);
}

/**
 * Atomically restores a JSON backup into Capacitor Preferences:
 * 1. Performs complete in-memory validation first (zero writes if invalid).
 * 2. Snapshots all 6 target storage keys before touching Preferences.
 * 3. Writes all 6 keys and verifies each with immediate read-back.
 * 4. Automatically rolls back ALL keys to snapshot if any write/verify fails.
 */
export async function restoreBackupAtomically(
  rawText: string,
  adapter: KeyValueAdapter = capacitorPreferencesAdapter
): Promise<AtomicRestoreResult> {
  const validation = validateBackupJson(rawText);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
    };
  }

  const targetKeys = [
    APP_STORAGE_KEYS.settings,
    APP_STORAGE_KEYS.reminders,
    APP_STORAGE_KEYS.cityMeta,
    APP_STORAGE_KEYS.daily,
    APP_STORAGE_KEYS.favorites,
    APP_STORAGE_KEYS.tasbeeh,
  ] as const;

  // Snapshot pre-restore state
  const snapshot = new Map<string, string | null>();
  try {
    for (const key of targetKeys) {
      snapshot.set(key, await adapter.get(key));
    }
  } catch {
    return {
      ok: false,
      errors: ['تعذر قراءة الحالة الحالية قبل الاستعادة؛ لم يتم تعديل أي بيانات.'],
    };
  }

  const { sanitizedState, payload } = validation;
  const writes: Array<[string, string]> = [
    [APP_STORAGE_KEYS.settings, JSON.stringify(sanitizedState.settings)],
    [APP_STORAGE_KEYS.reminders, JSON.stringify(sanitizedState.reminders)],
    [
      APP_STORAGE_KEYS.cityMeta,
      JSON.stringify(buildCityMeta(sanitizedState.reminders.cityId)),
    ],
    [APP_STORAGE_KEYS.daily, JSON.stringify(sanitizedState.daily)],
    [APP_STORAGE_KEYS.favorites, JSON.stringify(sanitizedState.favorites)],
    [APP_STORAGE_KEYS.tasbeeh, JSON.stringify(sanitizedState.tasbeeh)],
  ];

  const rollback = async () => {
    for (const [key, prevVal] of snapshot.entries()) {
      try {
        if (prevVal === null) {
          await adapter.remove(key);
        } else {
          await adapter.set(key, prevVal);
        }
      } catch {
        // Best-effort restore per key during rollback
      }
    }
  };

  try {
    for (const [key, serialized] of writes) {
      await adapter.set(key, serialized);
    }
    for (const [key, serialized] of writes) {
      const readBack = await adapter.get(key);
      if (readBack !== serialized) {
        await rollback();
        return {
          ok: false,
          errors: [
            'فشل التحقق من سلامة البيانات أثناء الاستعادة وتم التراجع الكامل دون تعديل بياناتك.',
          ],
          rolledBack: true,
        };
      }
    }
  } catch {
    await rollback();
    return {
      ok: false,
      errors: [
        'حدث خطأ أثناء الكتابة في ذاكرة الجهاز وتم التراجع الكامل لحماية بياناتك.',
      ],
      rolledBack: true,
    };
  }

  writeThemeVisualHint(sanitizedState.settings);

  return {
    ok: true,
    state: sanitizedState,
    meta: {
      createdAt: payload.createdAt,
      appVersion: payload.appVersion,
      schemaVersion: payload.schemaVersion,
    },
  };
}

export async function exportBackupToAndroidShare(
  state: PersistedAppState
): Promise<
  | { ok: true; fileName: string }
  | { ok: false; cancelled?: boolean; error: string }
> {
  const json = serializeBackupJson(state);
  const dateKey = getLibyaDateKey();
  const fileName = `azkar-alawabin-backup-${dateKey}.json`;

  try {
    const writeResult = await Filesystem.writeFile({
      path: fileName,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title: 'نسخة احتياطية — أذكار الأوابين',
      text: `النسخة الاحتياطية لتطبيق أذكار الأوابين (${dateKey})`,
      files: [writeResult.uri],
      dialogTitle: 'حفظ أو مشاركة النسخة الاحتياطية',
    });

    return { ok: true, fileName };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const lower = message.toLowerCase();
    if (lower.includes('cancel') || lower.includes('dismiss')) {
      return { ok: false, cancelled: true, error: 'تم إلغاء مشاركة النسخة الاحتياطية.' };
    }
    return {
      ok: false,
      error: 'تعذر إنشاء أو مشاركة ملف النسخة الاحتياطية على الجهاز.',
    };
  }
}
