import { Preferences } from '@capacitor/preferences';
import { THEME_HINT_LOCAL_KEY } from './storageKeys';
import type { ThemeVisualHint, UserSettings } from './types';

export interface KeyValueAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

/**
 * Primary Capacitor Preferences adapter (Android SharedPreferences: "CapacitorStorage").
 */
export const capacitorPreferencesAdapter: KeyValueAdapter = {
  async get(key: string): Promise<string | null> {
    const { value } = await Preferences.get({ key });
    return value;
  },
  async set(key: string, value: string): Promise<void> {
    await Preferences.set({ key, value });
  },
  async remove(key: string): Promise<void> {
    await Preferences.remove({ key });
  },
  async keys(): Promise<string[]> {
    const result = await Preferences.keys();
    return result.keys;
  },
};

/**
 * Deterministic in-memory adapter for Vitest unit tests.
 */
export function createMemoryKeyValueAdapter(
  initial: Record<string, string> = {}
): KeyValueAdapter {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    async get(key: string): Promise<string | null> {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    async set(key: string, value: string): Promise<void> {
      store.set(key, value);
    },
    async remove(key: string): Promise<void> {
      store.delete(key);
    },
    async keys(): Promise<string[]> {
      return Array.from(store.keys());
    },
  };
}

/**
 * Writes a lightweight one-way visual hint in localStorage strictly to prevent
 * theme/color FOUC in index.html before Preferences hydration completes.
 */
export function writeThemeVisualHint(settings: UserSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const hint: ThemeVisualHint = {
      theme: settings.theme,
      accentColor: settings.accentColor,
      sacredFont: settings.sacredFont,
      lineHeightScale: settings.lineHeightScale,
    };
    window.localStorage.setItem(THEME_HINT_LOCAL_KEY, JSON.stringify(hint));
  } catch {
    // Ignore WebView localStorage restrictions
  }
}
