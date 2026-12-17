import { createMMKV } from 'react-native-mmkv';

// react-native-mmkv v4 exports a factory (`createMMKV`), not an `MMKV` class.
// Methods used here: getString / set / remove / clearAll / getAllKeys.
export const mmkv = createMMKV({ id: 'user-state' });

export const storage = {
  getString: (key: string): string | null => mmkv.getString(key) ?? null,
  setString: (key: string, value: string) => mmkv.set(key, value),
  delete: (key: string) => {
    mmkv.remove(key);
  },
  clearAll: () => mmkv.clearAll(),
};

export function getJSON<T>(key: string, fallback: T): T {
  const s = mmkv.getString(key);
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export function setJSON<T>(key: string, value: T) {
  mmkv.set(key, JSON.stringify(value));
}
