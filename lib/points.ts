// Points balance helpers.
//
// The balance was previously stored under the `coins` name in MMKV and in
// exported backups. Reading keeps that legacy key working so an upgrade never
// loses a student's balance; new writes use `points`.

import { sha256Hex } from './sha256.ts';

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

// ---------------------------------------------------------------------------
// One-time rewards for repeatable quiz modes
// ---------------------------------------------------------------------------

/** Modes without a practice-set key or a once-per-day gate. */
export const REWARD_MODES = ['retest', 'bookmarks', 'marathon', 'smart'] as const;
export type RewardMode = (typeof REWARD_MODES)[number];

/**
 * Upper bound for the rewarded-attempt ledger. At the limit no new reward is
 * paid (and nothing is evicted): silently dropping old keys would let a
 * previously rewarded quiz earn again.
 */
export const MAX_REWARDED_ATTEMPTS = 10_000;

const REWARDED_KEY_RE = /^(retest|bookmarks|marathon|smart):[0-9a-f]{64}$/;

export function isRewardMode(mode: string): mode is RewardMode {
  return (REWARD_MODES as readonly string[]).includes(mode);
}

/**
 * Deterministic content identity: mode + sorted unique stable question ids,
 * hashed so long marathon sets stay a fixed size. Order, duplicates, option
 * order and question text never affect the key.
 */
export function attemptRewardKey(
  mode: string,
  qids: readonly (string | null | undefined)[]
): string | null {
  if (!isRewardMode(mode)) return null;
  const ids = Array.from(
    new Set(qids.filter((q): q is string => typeof q === 'string' && q.length > 0))
  ).sort();
  if (ids.length === 0) return null;
  return `${mode}:${sha256Hex(ids.join(','))}`;
}

export function sanitizeRewardedAttempts(raw: unknown): Record<string, true> {
  const out: Record<string, true> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === true && REWARDED_KEY_RE.test(key)) out[key] = true;
  }
  return out;
}

export interface RewardGate {
  /** This mode needs a content-identity reward gate. */
  rewardMode: boolean;
  attemptKey: string | null;
  /** Points must not be paid for this attempt. */
  repeatBlocked: boolean;
  /** The key can be recorded after this attempt. */
  shouldRecord: boolean;
}

/**
 * Decide whether a repeatable attempt may earn points. A missing/invalid
 * identity or a full ledger fails closed (no points), so repeat protection can
 * never be bypassed into unlimited rewards.
 */
export function evaluateRewardGate(
  mode: string,
  qids: readonly (string | null | undefined)[],
  ledger: Record<string, true>
): RewardGate {
  if (!isRewardMode(mode)) {
    return { rewardMode: false, attemptKey: null, repeatBlocked: false, shouldRecord: false };
  }
  const attemptKey = attemptRewardKey(mode, qids);
  if (attemptKey === null) {
    return { rewardMode: true, attemptKey: null, repeatBlocked: true, shouldRecord: false };
  }
  const seen = ledger[attemptKey] === true;
  const full = Object.keys(ledger).length >= MAX_REWARDED_ATTEMPTS;
  return {
    rewardMode: true,
    attemptKey,
    repeatBlocked: seen || full,
    shouldRecord: !seen && !full,
  };
}
