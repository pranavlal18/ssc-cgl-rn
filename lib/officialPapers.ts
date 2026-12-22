import { MockPaper } from './mock';
import { formatMarkValue } from './marks';
import { mmkv } from './storage';

export const OFFICIAL_PAPERS_BASE_URL = 'https://pranavlal18.github.io/ssc-cgl-rn';
export const OFFICIAL_PAPERS_INDEX_URL = `${OFFICIAL_PAPERS_BASE_URL}/papers/index.json`;
const MAX_PAPER_BYTES = 5 * 1024 * 1024;
const ALLOWED_HOST = 'pranavlal18.github.io';
const MANIFEST_KEY = 'official_papers_manifest_v1';
const PAPER_PREFIX = 'official_paper_v1_';

export type OfficialExamId = 'ssc_cgl' | 'ssc_chsl' | 'rrb_ntpc';
export type OfficialStage = 'tier1' | 'tier2' | 'cbt1' | 'cbt2_level6' | string;

export interface OfficialPaperMeta {
  id: string;
  examId: OfficialExamId | string;
  examCategory: 'ssc' | 'railway';
  stage: OfficialStage;
  examDate: string;
  shift: string;
  title: string;
  durationSec: number;
  correctMark: number;
  wrongMark: number;
  questionCount: number;
  sectionCount: number;
  sizeBytes: number;
  sha256: string;
  url: string;
}

export interface OfficialPapersManifest {
  schemaVersion: number;
  updatedAt: string;
  papers: OfficialPaperMeta[];
}

export function isAllowedPaperUrl(raw: string): boolean {
  try {
    const trimmed = raw.trim();
    if (!trimmed.startsWith('https://')) return false;
    const u = new URL(trimmed);
    return u.protocol === 'https:' && u.hostname.toLowerCase() === ALLOWED_HOST && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function sortPapersNewestFirst<T extends { examDate: string; shift?: string; id: string }>(
  list: readonly T[]
): T[] {
  return [...list].sort((a, b) => {
    const dc = b.examDate.localeCompare(a.examDate);
    if (dc !== 0) return dc;
    const sc = (b.shift ?? '').localeCompare(a.shift ?? '');
    if (sc !== 0) return sc;
    return b.id.localeCompare(a.id);
  });
}

export function formatPaperDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mi = Number(m[2]) - 1;
  return `${Number(m[3])} ${months[mi] ?? m[2]} ${m[1]}`;
}

export function stageShortLabel(stage: string): string {
  switch (stage) {
    case 'tier1':
      return 'Tier-I';
    case 'tier2':
      return 'Tier-II';
    case 'cbt1':
      return 'CBT-1';
    case 'cbt2_level6':
      return 'CBT-2 · SM';
    default:
      return stage;
  }
}

export function isSafePaperId(id: string): boolean {
  return /^[a-z0-9_-]{3,100}$/i.test(id);
}

export function loadCachedManifest(): OfficialPapersManifest {
  const raw = mmkv.getString(MANIFEST_KEY);
  if (!raw) return { schemaVersion: 1, updatedAt: '', papers: [] };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.papers)) {
      return {
        schemaVersion: Number(parsed.schemaVersion) || 1,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        papers: sortPapersNewestFirst(
          parsed.papers.filter(
            (p: any) =>
              p &&
              typeof p.id === 'string' &&
              isSafePaperId(p.id) &&
              typeof p.examDate === 'string' &&
              typeof p.title === 'string'
          )
        ),
      };
    }
  } catch {
    // ignore corrupt cache
  }
  return { schemaVersion: 1, updatedAt: '', papers: [] };
}

export function getDownloadedPaperIds(): Set<string> {
  const manifest = loadCachedManifest();
  const out = new Set<string>();
  for (const p of manifest.papers) {
    if (mmkv.getString(PAPER_PREFIX + p.id)) {
      out.add(p.id);
    }
  }
  return out;
}

export function getDownloadedPaperById(id: string): MockPaper | null {
  if (!isSafePaperId(id)) return null;
  const raw = mmkv.getString(PAPER_PREFIX + id);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || !Array.isArray(p.sections) || p.sections.length === 0) return null;
    const totalQuestions = p.sections.reduce(
      (sum: number, s: any) => sum + (Array.isArray(s?.questions) ? s.questions.length : 0),
      0
    );
    if (totalQuestions === 0) return null;
    const correctMark = typeof p.correctMark === 'number' && p.correctMark > 0 ? p.correctMark : 2;
    const wrongMark = typeof p.wrongMark === 'number' && p.wrongMark <= 0 ? p.wrongMark : -0.5;
    const durationSec = typeof p.durationSec === 'number' && p.durationSec > 0 ? p.durationSec : 3600;
    return {
      id: p.id,
      title: String(p.title || id),
      subtitle: `${formatPaperDate(String(p.examDate || ''))}${p.shift ? ` · ${p.shift}` : ''} · ${totalQuestions} Q · ${Math.round(durationSec / 60)} min · +${correctMark} / ${formatMarkValue(wrongMark)}`,
      durationSec,
      sections: p.sections,
      totalQuestions,
      correctMark,
      wrongMark,
      examCategory: p.examCategory === 'railway' ? 'railway' : 'ssc',
    };
  } catch {
    return null;
  }
}

export function deleteOfficialPaper(id: string): void {
  if (!isSafePaperId(id)) return;
  mmkv.remove(PAPER_PREFIX + id);
}

export async function syncOfficialPapersIndex(): Promise<OfficialPapersManifest> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const resp = await fetch(OFFICIAL_PAPERS_INDEX_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const text = await resp.text();
    if (text.length > MAX_PAPER_BYTES) {
      throw new Error('Papers index exceeds 5 MB limit.');
    }
    const parsed = JSON.parse(text);
    const list: OfficialPaperMeta[] = Array.isArray(parsed?.papers)
      ? parsed.papers.filter(
          (p: any) =>
            p &&
            typeof p.id === 'string' &&
            isSafePaperId(p.id) &&
            typeof p.examId === 'string' &&
            typeof p.examDate === 'string' &&
            typeof p.title === 'string' &&
            typeof p.url === 'string'
        )
      : [];
    const manifest: OfficialPapersManifest = {
      schemaVersion: Number(parsed?.schemaVersion) || 1,
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      papers: sortPapersNewestFirst(list),
    };
    mmkv.set(MANIFEST_KEY, JSON.stringify(manifest));
    return manifest;
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadOfficialPaper(meta: OfficialPaperMeta): Promise<MockPaper> {
  if (!isSafePaperId(meta.id)) {
    throw new Error('Invalid paper identifier.');
  }
  const fullUrl = meta.url.startsWith('https://')
    ? meta.url
    : `${OFFICIAL_PAPERS_BASE_URL}/${meta.url.replace(/^\/+/, '')}`;
  if (!isAllowedPaperUrl(fullUrl)) {
    throw new Error('Blocked untrusted paper URL.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const resp = await fetch(fullUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const text = await resp.text();
    if (text.length > MAX_PAPER_BYTES) {
      throw new Error('Paper exceeds 5 MB size limit.');
    }
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.sections) || parsed.sections.length === 0) {
      throw new Error('Invalid paper format.');
    }
    mmkv.set(PAPER_PREFIX + meta.id, text);
    const mock = getDownloadedPaperById(meta.id);
    if (!mock) {
      mmkv.remove(PAPER_PREFIX + meta.id);
      throw new Error('Paper contains no valid questions.');
    }
    return mock;
  } finally {
    clearTimeout(timer);
  }
}
