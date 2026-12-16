import { mmkv } from './storage';
import currentAffairsBundled from '../assets/data/current_affairs.json';

const REMOTE_URL = 'https://<your-username>.github.io/<repo-name>/current_affairs.json';
const CACHE_KEY = 'ca_cache';
const CACHE_TS_KEY = 'ca_cache_ts';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface CAItem {
  q: string;
  options: string[];
  answer: number;
  explain: string;
  category: string;
  title?: string;
}

export interface CADay {
  date: string;
  items: CAItem[];
}

export interface CAData {
  generated?: string;
  days: CADay[];
}

export async function syncCurrentAffairs(): Promise<CAData> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(REMOTE_URL, { cache: 'no-store', signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const fresh: CAData = await res.json();
    const local = mmkv.getString(CACHE_KEY);
    const localTs = Number(mmkv.getString(CACHE_TS_KEY) ?? '0');
    const isStale = Date.now() - localTs > MAX_AGE_MS;
    const isDifferent = local && JSON.stringify(fresh) !== local;

    if (!local || isStale || isDifferent) {
      mmkv.set(CACHE_KEY, JSON.stringify(fresh));
      mmkv.set(CACHE_TS_KEY, String(Date.now()));
      console.log('[CA] Updated from remote');
      return fresh;
    }

    console.log('[CA] Using cache');
    return JSON.parse(local!);
  } catch (e) {
    console.warn('[CA] Fetch failed, using bundled:', e);
    return normalizeCAData(currentAffairsBundled as any);
  }
}

function normalizeCAData(raw: any): CAData {
  if (!raw?.days) return { days: [] };
  return {
    generated: raw.generated,
    days: raw.days.map((d: any) => ({
      date: d.date,
      items: (d.items ?? []).map((item: any) => ({
        q: item[0] ?? '',
        options: item[1] ?? [],
        answer: item[2] ?? 0,
        explain: item[3] ?? '',
        category: item[4] ?? 'General',
        title: item[5],
      })),
    })),
  };
}

export function getCAData(): CAData {
  const local = mmkv.getString(CACHE_KEY);
  if (local) return JSON.parse(local);
  return normalizeCAData(currentAffairsBundled as any);
}

export function flattenCA(data: CAData): (CAItem & { date: string })[] {
  return data.days.flatMap(day =>
    day.items.map(item => ({ ...item, date: day.date }))
  );
}