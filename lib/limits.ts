// Shared bounds for the daily study-time budget.
//
// Kept in its own zero-import module so `lib/study.ts` can mirror the values
// (it must keep zero runtime imports for Node's type stripping) while
// `lib/stats.ts`, `lib/strategy.ts`, the Focus screen and its tests all read
// the same source of truth.

export const DAILY_MINUTES_MIN = 10;
export const DAILY_MINUTES_MAX = 720;
