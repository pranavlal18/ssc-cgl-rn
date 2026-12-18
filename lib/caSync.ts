import { mmkv } from './storage';
import currentAffairsBundled from '../assets/data/current_affairs.json';

// GitHub Pages URL for daily current affairs (auto-deployed by .github/workflows/current-affairs.yml)
const REMOTE_URL = 'https://pranavlal18.github.io/ssc-cgl-rn/current_affairs.json';
const REMOTE_CONFIGURED = true;
const CACHE_KEY = 'ca_cache';
const CACHE_TS_KEY = 'ca_cache_ts';
const MAX_CA_BYTES = 5 * 1024 * 1024;
const MAX_CA_DAYS = 30;

function safeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return undefined;
}

export interface CACard {
  date: string;
  title: string;
  body: string;
  tags: string[];
  sourceUrl?: string;
  category?: string;
}

export interface CADay {
  date: string;
  cards: { title: string; body: string; tags: string[]; sourceUrl?: string; category?: string }[];
}

export interface CAData {
  generated?: string;
  days: CADay[];
}

function normalizeCard(raw: any): CADay['cards'][number] {
  // Current pipeline shape: { title, body, tags, source_url }
  if (raw && !Array.isArray(raw) && typeof raw === 'object') {
    return {
      title: String(raw.title ?? ''),
      body: String(raw.body ?? ''),
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      sourceUrl: safeHttpUrl(raw.source_url ?? raw.sourceUrl),
      category: raw.category ?? raw.cat ?? undefined,
    };
  }
  // Legacy/alternative shape: [q, options, answer, explain, category, title]
  if (Array.isArray(raw)) {
    return {
      title: String(raw[5] ?? raw[0] ?? 'Update'),
      body: String(raw[3] ?? raw[1] ?? ''),
      tags: raw[4] ? [String(raw[4])] : [],
      category: raw[4] ? String(raw[4]) : undefined,
    };
  }
  return { title: 'Update', body: '', tags: [] };
}

export function normalizeCAData(raw: any): CAData {
  const daysIn: any[] = Array.isArray(raw?.days) ? raw.days : [];
  const days: CADay[] = daysIn
    .map((d: any) => ({
      date: String(d?.date ?? ''),
      cards: (Array.isArray(d?.cards) ? d.cards : Array.isArray(d?.items) ? d.items : [])
        .map(normalizeCard)
        .filter((c: any) => c.title || c.body),
    }))
    .filter((d: CADay) => d.cards.length > 0)
    .sort((a: CADay, b: CADay) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { generated: raw?.generated, days };
}

function getBundled(): CAData {
  return normalizeCAData(currentAffairsBundled as any);
}

function readCache(): CAData | null {
  const local = mmkv.getString(CACHE_KEY);
  if (!local) return null;
  try {
    const parsed = normalizeCAData(JSON.parse(local));
    return parsed.days.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function getCAData(): CAData {
  return readCache() ?? getBundled();
}

export function getCALastSync(): number | null {
  const ts = Number(mmkv.getString(CACHE_TS_KEY) ?? '0');
  return ts > 0 ? ts : null;
}

export async function syncCurrentAffairs(): Promise<CAData> {
  if (!REMOTE_CONFIGURED) {
    // No remote configured yet: serve cached/bundled data without a network call.
    return getCAData();
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(REMOTE_URL, { cache: 'no-store', signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentLen = Number(res.headers.get('content-length') ?? '0');
    if (contentLen > MAX_CA_BYTES) throw new Error('Current affairs feed exceeds size limit');
    const text = await res.text();
    if (text.length > MAX_CA_BYTES) throw new Error('Current affairs feed exceeds size limit');
    const fresh = normalizeCAData(JSON.parse(text));
    if (fresh.days.length === 0) return getCAData();
    // Preserve multi-day history by merging fresh days over cached days, capped at MAX_CA_DAYS.
    const existing = readCache();
    const byDate = new Map<string, CADay>();
    for (const d of existing?.days ?? []) byDate.set(d.date, d);
    for (const d of fresh.days) byDate.set(d.date, d);
    const merged: CAData = {
      generated: fresh.generated ?? existing?.generated,
      days: Array.from(byDate.values())
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .slice(0, MAX_CA_DAYS),
    };
    mmkv.set(CACHE_KEY, JSON.stringify(merged));
    mmkv.set(CACHE_TS_KEY, String(Date.now()));
    return merged;
  } catch (e) {
    console.warn('[CA] Fetch failed, using local data:', e);
    return getCAData();
  }
}

/** Newest first, flattened list of cards with their day's date attached. */
export function flattenCA(data: CAData): CACard[] {
  const days = [...data.days].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const out: CACard[] = [];
  for (const day of days) {
    for (const card of day.cards) {
      out.push({ ...card, date: day.date });
    }
  }
  return out;
}
