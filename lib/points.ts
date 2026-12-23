// Points balance helpers.
//
// The balance was previously stored under the `coins` name in MMKV and in
// exported backups. Reading keeps that legacy key working so an upgrade never
// loses a student's balance; new writes use `points`.

export const POINTS_MIN = -1_000_000;
export const POINTS_MAX = 100_000_000;

export function normalizePoints(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(POINTS_MIN, Math.min(POINTS_MAX, Math.floor(value)));
}

/** Read `points`, falling back to the legacy `coins` field when it is malformed. */
export function readStoredPoints(raw: unknown): number {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
  const source = raw as Record<string, unknown>;
  if (typeof source.points === 'number' && Number.isFinite(source.points)) {
    return normalizePoints(source.points);
  }
  if (typeof source.coins === 'number' && Number.isFinite(source.coins)) {
    return normalizePoints(source.coins);
  }
  return 0;
}
