// Pure per-section countdown math for timed exams (SSC CGL Tier-I uses four
// separately timed 15-minute subjects). No runtime imports: Node-testable.

export interface SectionTimerState {
  /** Elapsed time carried over from earlier sessions, per section. */
  baseSpentMs: number[];
  /** Wall-clock start of the current session per section (null = paused). */
  startedAt: (number | null)[];
}

const MAX_SECTION_MS = 24 * 60 * 60 * 1000;

export function createSectionTimerState(count: number, savedSpentMs?: number[] | null): SectionTimerState {
  const safeCount = Math.max(0, Math.floor(count));
  const saved = sanitizeSpentMs(savedSpentMs, safeCount);
  return {
    baseSpentMs: saved ?? Array(safeCount).fill(0),
    startedAt: Array(safeCount).fill(null),
  };
}

/** Keep only `count` finite, non-negative values (clamped to a day). */
export function sanitizeSpentMs(raw: unknown, count: number): number[] | null {
  if (!Array.isArray(raw) || raw.length !== count) return null;
  const out: number[] = [];
  for (const value of raw) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
    out.push(Math.min(MAX_SECTION_MS, Math.floor(value)));
  }
  return out;
}

export function elapsedMs(state: SectionTimerState, index: number, nowMs: number): number {
  const base = state.baseSpentMs[index] ?? 0;
  const startedAt = state.startedAt[index];
  const live = startedAt != null ? Math.max(0, nowMs - startedAt) : 0;
  return base + live;
}

export function remainingMs(
  state: SectionTimerState,
  index: number,
  nowMs: number,
  limitMs: number
): number {
  if (!(limitMs > 0)) return Number.POSITIVE_INFINITY;
  return Math.max(0, limitMs - elapsedMs(state, index, nowMs));
}

export function isSectionLocked(
  state: SectionTimerState,
  index: number,
  nowMs: number,
  limitMs: number
): boolean {
  return limitMs > 0 && elapsedMs(state, index, nowMs) >= limitMs;
}

export function lockedFlags(state: SectionTimerState, nowMs: number, limitMs: number): boolean[] {
  return state.baseSpentMs.map((_, i) => isSectionLocked(state, i, nowMs, limitMs));
}

/** Next unlocked section, searching forward from `from` and wrapping once. */
export function firstUnlockedSection(flags: boolean[], from = -1): number | null {
  const count = flags.length;
  if (count === 0) return null;
  for (let k = 1; k <= count; k++) {
    const i = (((from + k) % count) + count) % count;
    if (!flags[i]) return i;
  }
  return null;
}

/** Elapsed values to persist in a draft at this instant. */
export function snapshotSpentMs(state: SectionTimerState, nowMs: number): number[] {
  return state.baseSpentMs.map((_, i) => elapsedMs(state, i, nowMs));
}
