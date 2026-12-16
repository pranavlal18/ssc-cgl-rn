// eslint-disable-next-line @typescript-eslint/no-var-requires
const { MMKV } = require('react-native-mmkv');

const mmkvInstance = new MMKV({ id: 'user-state' });

export const mmkv = mmkvInstance;

export const storage = {
  getString: (key: string) => mmkvInstance.getString(key) ?? null,
  setString: (key: string, value: string) => mmkvInstance.set(key, value),
  delete: (key: string) => mmkvInstance.delete(key),
  clearAll: () => mmkvInstance.clearAll(),
};

export function getJSON<T>(key: string, fallback: T): T {
  const s = mmkvInstance.getString(key);
  return s ? JSON.parse(s) : fallback;
}

export function setJSON<T>(key: string, value: T) {
  mmkvInstance.set(key, JSON.stringify(value));
}