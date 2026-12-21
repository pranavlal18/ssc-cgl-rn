// Daily study-streak rules. Pure calendar-date logic, no timers.
//
// A streak stays alive while its last activity day is today or yesterday.
// Any successful study action (quiz, mock, aptitude set, CBAT run, tracker
// mark) advances it at most once per local day.
//
// Kept import-free like `study.ts` so Node's test runner can execute it
// directly with native TypeScript type stripping.

export interface DailyStreakResult {
  streak: number;
  lastActiveDate: string;
  /** False when today was already counted (nothing changed). */
  counted: boolean;
}

/** Previous calendar day for a `YYYY-MM-DD` string; '' when malformed. */
function previousDayISO(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 86_400_000;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

function clampStreak(streak: number): number {
  return Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0;
}

/** True while the stored streak can still be extended today. */
export function isStreakActive(
  streak: number,
  lastActiveDate: string | null,
  todayISO: string
): boolean {
  if (!lastActiveDate || clampStreak(streak) <= 0) return false;
  return lastActiveDate === todayISO || lastActiveDate === previousDayISO(todayISO);
}

/** Streak to display: the stored count only while it is still alive. */
export function effectiveStreak(
  streak: number,
  lastActiveDate: string | null,
  todayISO: string
): number {
  return isStreakActive(streak, lastActiveDate, todayISO) ? clampStreak(streak) : 0;
}

/** Advance the streak for activity on `todayISO` (at most once per day). */
export function nextDailyStreak(
  streak: number,
  lastActiveDate: string | null,
  todayISO: string
): DailyStreakResult {
  const current = clampStreak(streak);
  if (lastActiveDate === todayISO) {
    return { streak: current, lastActiveDate: todayISO, counted: false };
  }
  if (lastActiveDate === previousDayISO(todayISO)) {
    return { streak: current + 1, lastActiveDate: todayISO, counted: true };
  }
  return { streak: 1, lastActiveDate: todayISO, counted: true };
}
