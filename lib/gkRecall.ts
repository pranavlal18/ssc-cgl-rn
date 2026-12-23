// Pure spaced-repetition logic for GK Recall (one-liner cards).
//
// No runtime imports so Node tests can execute this file directly. Persisted
// card keys are stable one-liner ids (`ol_000001`) issued by the content
// pipeline; they never depend on question text or position.

export const GK_INTERVALS_DAYS = [0, 1, 3, 7, 14, 30, 60] as const;
export const GK_MAX_BOX = GK_INTERVALS_DAYS.length - 1;

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const CARD_ID_RE = /^ol_\d{6}$/;
const SUBJECT_ID_RE = /^[a-z0-9_]{1,40}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MAX_CARDS = 60_000;
const MAX_SESSION_CARDS = 200;
const MAX_NEW_SEEN_DAYS = 60;

export type GkGrade = 'again' | 'hard' | 'good' | 'easy';

export interface GkCardEntry {
  /** SRS box: index into GK_INTERVALS_DAYS. 0 means "relearning". */
  box: number;
  /** Epoch ms when the card is next due. */
  dueAt: number;
  /** Total reviews. */
  reps: number;
  /** Times the card was forgotten after being learned. */
  lapses: number;
  lastSeenAt: number;
  /** Content subject id (`english_grammar`, `history`, …) for exam-aware filtering. */
  subjectId?: string;
}

export interface GkRecallSettings {
  /** New cards introduced per local day. */
  dailyNewLimit: number;
  /** Maximum cards in one recall session. */
  sessionBatchSize: number;
  /** Delay before an "Again" card is due again. */
  againDelayMinutes: number;
  /** Local-only opt-in daily reminder. */
  reminderEnabled: boolean;
  /** `HH:MM` in the device's local time. */
  reminderTime: string;
}

export const DEFAULT_GK_SETTINGS: GkRecallSettings = {
  dailyNewLimit: 10,
  sessionBatchSize: 30,
  againDelayMinutes: 10,
  reminderEnabled: false,
  reminderTime: '20:00',
};

export function isGkCardId(value: unknown): value is string {
  return typeof value === 'string' && CARD_ID_RE.test(value);
}

/** English grammar one-liners follow the Railway-only English hiding rule. */
export function isGkSubjectVisible(subjectId: string, activeExam?: string): boolean {
  return !(activeExam === 'rrb_ntpc_sm' && subjectId === 'english_grammar');
}

export function isValidReminderTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_RE.test(value);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function sanitizeGkCards(raw: unknown): Record<string, GkCardEntry> {
  const out: Record<string, GkCardEntry> = {};
  if (!isPlainObject(raw)) return out;
  let count = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (count >= MAX_CARDS) break;
    if (!isGkCardId(key) || !isPlainObject(value)) continue;
    const dueAt = typeof value.dueAt === 'number' && Number.isFinite(value.dueAt) && value.dueAt > 0 ? value.dueAt : 0;
    if (dueAt === 0) continue;
    out[key] = {
      box: clampInt(value.box, 0, GK_MAX_BOX, 0),
      dueAt,
      reps: clampInt(value.reps, 0, 100_000, 0),
      lapses: clampInt(value.lapses, 0, 100_000, 0),
      lastSeenAt:
        typeof value.lastSeenAt === 'number' && Number.isFinite(value.lastSeenAt) && value.lastSeenAt > 0
          ? value.lastSeenAt
          : 0,
      ...(typeof value.subjectId === 'string' && SUBJECT_ID_RE.test(value.subjectId)
        ? { subjectId: value.subjectId }
        : {}),
    };
    count++;
  }
  return out;
}

/** dateISO -> number of new cards introduced that day (kept for 60 days). */
export function sanitizeGkNewSeen(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlainObject(raw)) return out;
  const keys = Object.keys(raw)
    .filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort()
    .slice(-MAX_NEW_SEEN_DAYS);
  for (const key of keys) {
    out[key] = clampInt(raw[key], 0, 100, 0);
  }
  return out;
}

export function sanitizeGkSettings(raw: unknown): GkRecallSettings {
  const p = isPlainObject(raw) ? raw : {};
  return {
    dailyNewLimit: clampInt(p.dailyNewLimit, 1, 50, DEFAULT_GK_SETTINGS.dailyNewLimit),
    sessionBatchSize: clampInt(p.sessionBatchSize, 5, 100, DEFAULT_GK_SETTINGS.sessionBatchSize),
    againDelayMinutes: clampInt(p.againDelayMinutes, 1, 120, DEFAULT_GK_SETTINGS.againDelayMinutes),
    reminderEnabled: p.reminderEnabled === true,
    reminderTime: isValidReminderTime(p.reminderTime)
      ? p.reminderTime
      : DEFAULT_GK_SETTINGS.reminderTime,
  };
}

export function sanitizeGkCursor(raw: unknown): string | null {
  return isGkCardId(raw) ? raw : null;
}

function baseEntry(entry: GkCardEntry | undefined): GkCardEntry {
  return entry ?? { box: 0, dueAt: 0, reps: 0, lapses: 0, lastSeenAt: 0 };
}

/** Apply one grade. "Again" returns after the configured delay, not tomorrow. */
export function gradeGkCard(
  entry: GkCardEntry | undefined,
  grade: GkGrade,
  now: number,
  againDelayMinutes = DEFAULT_GK_SETTINGS.againDelayMinutes
): GkCardEntry {
  const current = baseEntry(entry);
  const reps = Math.min(100_000, current.reps + 1);
  if (grade === 'again') {
    return {
      box: 0,
      dueAt: now + Math.max(1, Math.floor(againDelayMinutes)) * MINUTE_MS,
      reps,
      lapses: Math.min(100_000, current.lapses + 1),
      lastSeenAt: now,
    };
  }
  const box =
    grade === 'hard'
      ? Math.max(1, current.box)
      : grade === 'good'
        ? Math.min(GK_MAX_BOX, Math.max(1, current.box + 1))
        : Math.min(GK_MAX_BOX, Math.max(2, current.box + 2));
  const intervalDays = Math.max(grade === 'hard' ? 0.5 : 1, GK_INTERVALS_DAYS[box] * (grade === 'hard' ? 0.5 : 1));
  return {
    box,
    dueAt: now + Math.round(intervalDays * DAY_MS),
    reps,
    lapses: current.lapses,
    lastSeenAt: now,
  };
}

export function isGkCardDue(entry: GkCardEntry | undefined, now: number): boolean {
  return !!entry && entry.dueAt > 0 && entry.dueAt <= now;
}

/** Due card ids, most overdue first. */
export function dueGkQids(cards: Record<string, GkCardEntry>, now: number): string[] {
  return Object.entries(cards)
    .filter(([, entry]) => isGkCardDue(entry, now))
    .sort((a, b) => a[1].dueAt - b[1].dueAt || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([qid]) => qid);
}

/** Whether a card's content belongs to the current exam mode. */
export function isGkCardVisibleForExam(entry: GkCardEntry | undefined, activeExam?: string): boolean {
  if (!entry) return false;
  return !entry.subjectId || isGkSubjectVisible(entry.subjectId, activeExam);
}

/** Due card ids that are visible for the active exam (single filtering rule). */
export function dueGkQidsForExam(
  cards: Record<string, GkCardEntry>,
  now: number,
  activeExam?: string
): string[] {
  return dueGkQids(cards, now).filter(qid => isGkCardVisibleForExam(cards[qid], activeExam));
}

export function countGkDue(cards: Record<string, GkCardEntry>, now: number): number {
  let n = 0;
  for (const entry of Object.values(cards)) if (isGkCardDue(entry, now)) n++;
  return n;
}

/** New cards still allowed today. */
export function newGkRemaining(settings: GkRecallSettings, newSeenToday: number): number {
  const seen = Number.isFinite(newSeenToday) ? Math.max(0, Math.floor(newSeenToday)) : 0;
  return Math.max(0, Math.min(settings.dailyNewLimit - seen, settings.dailyNewLimit));
}

/** Epoch ms of the next `HH:MM` reminder in local time (today or tomorrow). */
export function nextReminderAt(time: string, now: number): number | null {
  if (!isValidReminderTime(time)) return null;
  const [hh, mm] = time.split(':').map(Number);
  const d = new Date(now);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0, 0);
  if (target.getTime() <= now) target.setDate(target.getDate() + 1);
  return target.getTime();
}

export function formatReminderTime(time: string): string {
  if (!isValidReminderTime(time)) return DEFAULT_GK_SETTINGS.reminderTime;
  const [hh, mm] = time.split(':').map(Number);
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
}

export interface NewCardScanOptions<T extends { qid: string }> {
  cursor: string | null;
  limit: number;
  isKnown: (qid: string) => boolean;
  fetchAfter: (cursor: string | null, limit: number) => T[];
  maxPages?: number;
}

/** A card snapshot stored in the persisted session queue. */
export interface GkSessionCard {
  qid: string;
  q: string;
  a: string;
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
}

export interface GkSessionProgress {
  cards: GkSessionCard[];
  /** Index of the card being shown; equals cards.length when the batch is done. */
  index: number;
  revealed: boolean;
  grades: Record<GkGrade, number>;
  dueCount: number;
  newCount: number;
  startedAt: number;
  updatedAt: number;
}

function cleanText(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.length <= max ? value : null;
}

export function sanitizeGkSessionCard(raw: unknown): GkSessionCard | null {
  if (!isPlainObject(raw)) return null;
  if (!isGkCardId(raw.qid)) return null;
  const q = cleanText(raw.q, 2000);
  const a = cleanText(raw.a, 1000);
  const subjectId = typeof raw.subjectId === 'string' && SUBJECT_ID_RE.test(raw.subjectId) ? raw.subjectId : null;
  const chapterId = cleanText(raw.chapterId, 80);
  const chapterTitle = cleanText(raw.chapterTitle, 200);
  if (q === null || a === null || subjectId === null || chapterId === null || chapterTitle === null) {
    return null;
  }
  return { qid: raw.qid, q, a, subjectId, chapterId, chapterTitle };
}

export function sanitizeGkSession(raw: unknown): GkSessionProgress | null {
  if (!isPlainObject(raw) || !Array.isArray(raw.cards)) return null;
  const cards: GkSessionCard[] = [];
  const seen = new Set<string>();
  for (const item of raw.cards) {
    if (cards.length >= MAX_SESSION_CARDS) break;
    const card = sanitizeGkSessionCard(item);
    if (!card || seen.has(card.qid)) continue;
    seen.add(card.qid);
    cards.push(card);
  }
  if (cards.length === 0) return null;
  const gradesRaw = isPlainObject(raw.grades) ? raw.grades : {};
  const grades: Record<GkGrade, number> = {
    again: clampInt(gradesRaw.again, 0, 10_000, 0),
    hard: clampInt(gradesRaw.hard, 0, 10_000, 0),
    good: clampInt(gradesRaw.good, 0, 10_000, 0),
    easy: clampInt(gradesRaw.easy, 0, 10_000, 0),
  };
  const startedAt =
    typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) && raw.startedAt > 0
      ? raw.startedAt
      : 0;
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
      ? raw.updatedAt
      : startedAt;
  if (startedAt === 0) return null;
  return {
    cards,
    index: clampInt(raw.index, 0, cards.length, 0),
    revealed: raw.revealed === true,
    grades,
    dueCount: clampInt(raw.dueCount, 0, 10_000, 0),
    newCount: clampInt(raw.newCount, 0, 10_000, 0),
    startedAt,
    updatedAt,
  };
}

/** A session is resumable while it has ungraded cards left. */
export function isGkSessionResumable(session: GkSessionProgress | null | undefined): session is GkSessionProgress {
  return !!session && session.cards.length > 0 && session.index < session.cards.length;
}

/**
 * Pick new cards after a cursor without losing them when a session is
 * abandoned: the committed cursor only moves past cards that are already
 * known, never past a picked-but-ungraded card.
 */
export function takeNewCards<T extends { qid: string }>(
  options: NewCardScanOptions<T>
): { picked: T[]; committedCursor: string | null } {
  const { cursor, limit, isKnown, fetchAfter, maxPages = 20 } = options;
  if (limit <= 0) return { picked: [], committedCursor: cursor };
  const picked: T[] = [];
  let scanCursor = cursor;
  let committedCursor = cursor;
  let sawPicked = false;
  let pages = 0;
  scan: while (picked.length < limit && pages < maxPages) {
    pages++;
    const want = Math.max(16, limit - picked.length + 8);
    const page = fetchAfter(scanCursor, want);
    if (page.length === 0) break;
    for (const card of page) {
      scanCursor = card.qid;
      if (isKnown(card.qid)) {
        if (!sawPicked) committedCursor = card.qid;
        continue;
      }
      picked.push(card);
      sawPicked = true;
      if (picked.length >= limit) break scan;
    }
    if (page.length < want) break;
  }
  return { picked, committedCursor };
}
