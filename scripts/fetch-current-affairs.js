#!/usr/bin/env node
/**
 * Fetch daily current affairs from The Hindu + PIB
 * Output: assets/data/current_affairs.json
 * Run: node scripts/fetch-current-affairs.js
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { parseStringPromise } from 'xml2js';
import fetch from 'node-fetch';

const DATA_DIR = 'assets/data';
const OUTPUT_FILE = `${DATA_DIR}/current_affairs.json`;
const REMOTE_CA_URL = 'https://pranavlal18.github.io/ssc-cgl-rn/current_affairs.json';
const MAX_DAYS = 30;

// The Hindu RSS feeds (national news)
const HINDU_FEEDS = [
  { url: 'https://www.thehindu.com/news/national/feeder/default.rss', category: 'national' },
];

// PIB feeds - use official PIB RSS
const PIB_FEEDS = [
  { url: 'https://pib.gov.in/RssMain.aspx', category: 'pib' },
];

// Target number of cards per day
const TARGET_CARDS = 8;

// Categories relevant for SSC CGL
const SSC_RELEVANT_CATEGORIES = [
  'national', 'economy', 'polity', 'science', 'defence', 'environment',
  'health', 'education', 'international', 'schemes', 'reports', 'appointments'
];

// Helper: clean HTML tags and fix encoding
function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/�/g, '') // remove replacement chars
    .replace(/Keralam/g, 'Kerala') // fix common encoding issue
    .trim();
}

// Helper: extract image/first paragraph as body
function extractBody(content) {
  const clean = stripHtml(content);
  const sentences = clean.split(/[.!?]+/).filter(s => s.trim().length > 20);
  return sentences.slice(0, 3).join('. ').trim() + (sentences.length > 3 ? '...' : '');
}

// Helper: generate tags from keywords using word-boundary regex
function generateTags(title, body, category) {
  const tags = [category];
  const text = (title + ' ' + body).toLowerCase();
  const keywordMap = {
    'economy': ['\\beconomy\\b', '\\bgdp\\b', '\\binflation\\b', '\\bbudget\\b', '\\bfiscal\\b', '\\brupee\\b', '\\btrade\\b', '\\bexport\\b', '\\bimport\\b', '\\bbank\\b', '\\brbi\\b', '\\brevenue\\b', '\\btax\\b', '\\bfinance\\b'],
    'polity': ['\\bparliament\\b', '\\bbill\\b', '\\bact\\b', '\\bconstitution\\b', '\\bamendment\\b', '\\belection\\b', '\\bcommission\\b', '\\bgovernor\\b', '\\bpresident\\b', '\\bprime minister\\b', '\\bcabinet\\b', '\\bministry\\b', '\\bpolicy\\b', '\\bscheme\\b', '\\byojana\\b'],
    'science': ['\\bscience\\b', '\\bresearch\\b', '\\bsatellite\\b', '\\bisro\\b', '\\bdrdo\\b', '\\btechnology\\b', '\\binnovation\\b', '\\bspace\\b', '\\blaunch\\b', '\\bspace mission\\b', '\\bai\\b', '\\bartificial intelligence\\b'],
    'defence': ['\\bdefence\\b', '\\barmy\\b', '\\bnavy\\b', '\\bair force\\b', '\\bmissile\\b', '\\bdrdo\\b', '\\bborder\\b', '\\bsecurity\\b', '\\bagreement\\b', '\\bexercise\\b', '\\bindigen\\b'],
    'environment': ['\\bclimate\\b', '\\benvironment\\b', '\\bpollution\\b', '\\bforest\\b', '\\bwildlife\\b', '\\bcarbon\\b', '\\bgreen\\b', '\\brenewable\\b', '\\bsolar\\b', '\\btiger\\b', '\\bconservation\\b', '\\bcop\\b'],
    'health': ['\\bhealth\\b', '\\bhospital\\b', '\\bdisease\\b', '\\bvaccine\\b', '\\bcovid\\b', '\\bmedical\\b', '\\bayush\\b', '\\bwho\\b', '\\bpandemic\\b', '\\bimmun\\b', '\\bnutrition\\b'],
    'education': ['\\beducation\\b', '\\buniversity\\b', '\\biit\\b', '\\biim\\b', '\\bneet\\b', '\\bjee\\b', '\\bstudent\\b', '\\bexam\\b', '\\bncert\\b', '\\bugc\\b', '\\bscholarship\\b', '\\bskill\\b'],
    'international': ['\\binternational\\b', '\\bforeign\\b', '\\bsummit\\b', '\\bbilateral\\b', '\\btreaty\\b', '\\bun\\b', '\\bg20\\b', '\\bbrics\\b', '\\bquad\\b', '\\basean\\b', '\\bvisit\\b', '\\bagreement\\b', '\\bmou\\b'],
    'schemes': ['\\bscheme\\b', '\\byojana\\b', '\\bmission\\b', '\\bprogramme\\b', '\\binitiative\\b', '\\bportal\\b', '\\bbeneficiary\\b', '\\bsubsidy\\b', '\\bgrant\\b'],
    'reports': ['\\breport\\b', '\\bindex\\b', '\\branking\\b', '\\bsurvey\\b', '\\bcensus\\b', '\\bdata\\b', '\\bstatistics\\b', '\\bniti\\b', '\\bworld bank\\b', '\\bimf\\b', '\\bundp\\b'],
    'appointments': ['\\bappoint\\b', '\\belected\\b', '\\bnamed\\b', 'takes oath', '\\bresign\\b', '\\bretire\\b', '\\bchief\\b', '\\bdirector\\b', '\\bchairman\\b', '\\bsecretary\\b'],
    'infrastructure': ['\\bhighway\\b', '\\brailway\\b', '\\bport\\b', '\\bairport\\b', '\\bcorridor\\b', '\\bexpressway\\b', '\\bmetro\\b', '\\bbridge\\b', '\\btunnel\\b', '\\bpower\\b', '\\benergy\\b'],
  };
  for (const [tag, keywords] of Object.entries(keywordMap)) {
    if (keywords.some(k => new RegExp(k, 'i').test(text))) tags.push(tag);
  }
  return [...new Set(tags)].filter(t => SSC_RELEVANT_CATEGORIES.includes(t) || t === category);
}

// Helper: check if article is SSC-relevant
function isSscRelevant(title, body, tags) {
  const text = (title + ' ' + body).toLowerCase();
  // Must have at least one relevant tag beyond 'national'
  const relevantTags = tags.filter(t => t !== 'national');
  if (relevantTags.length > 0) return true;
  // Fallback: check for SSC keywords
  const sscKeywords = ['government', 'parliament', 'bill', 'scheme', 'policy', 'rbi', 'supreme court', 'high court', 'commission', 'ministry', 'national', 'state', 'international', 'agreement', 'launch', 'mission', 'report', 'index', 'census'];
  return sscKeywords.some(k => text.includes(k));
}

// Fetch and parse RSS feed
async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(feed.url, {
      headers: {
        'User-Agent': 'SSC-Mock-CA-Bot/1.0 (+https://github.com/pranavlal18/ssc-cgl-rn)',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
      },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const parsed = await parseStringPromise(xml, { explicitArray: false, trim: true });

    const items = parsed.rss?.channel?.item || parsed.feed?.entry || [];
    const arr = Array.isArray(items) ? items : [items];

    return arr.map(item => {
      const title = item.title?._ || item.title || item['dc:title'] || '';
      const link = item.link?._ || item.link || item.guid?._ || item.id || '';
      const description = item.description?._ || item.description || item.summary?._ || item.content?._ || '';
      const pubDate = item.pubDate || item.published || item.updated || item['dc:date'] || new Date().toISOString();

      return {
        title: stripHtml(title),
        link: stripHtml(link),
        body: extractBody(description),
        pubDate: new Date(pubDate).toISOString().split('T')[0],
        category: feed.category,
      };
    }).filter(x => x.title && x.body && x.title.length > 10);
  } catch (e) {
    console.warn(`[CA] Feed ${feed.url} failed:`, e.message);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function readExistingDaysLocal() {
  if (!existsSync(OUTPUT_FILE)) return [];
  try {
    const raw = JSON.parse(readFileSync(OUTPUT_FILE, 'utf8'));
    return Array.isArray(raw?.days) ? raw.days : [];
  } catch (e) {
    console.warn('[CA] Could not parse existing local CA file:', e.message);
    return [];
  }
}

async function fetchExistingDaysRemote() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(REMOTE_CA_URL, { signal: controller.signal });
    if (!res.ok) return [];
    const raw = await res.json();
    return Array.isArray(raw?.days) ? raw.days : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function mergeDaysHistory(dayLists, today, todayCards) {
  const byDate = new Map();
  for (const list of dayLists) {
    for (const day of list) {
      const date = typeof day?.date === 'string' ? day.date.trim() : '';
      const cards = Array.isArray(day?.cards) ? day.cards : [];
      if (!date || cards.length === 0) continue;
      if (!byDate.has(date)) {
        byDate.set(date, { date, cards });
      }
    }
  }
  if (todayCards.length > 0) {
    byDate.set(today, { date: today, cards: todayCards });
  }
  return [...byDate.values()]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, MAX_DAYS);
}

// Main fetch function
async function fetchAll() {
  console.log('[CA] Fetching feeds...');
  const allItems = [];

  const feedPromises = [...HINDU_FEEDS, ...PIB_FEEDS].map(fetchFeed);
  const results = await Promise.all(feedPromises);
  results.forEach(arr => allItems.push(...arr));

  console.log(`[CA] Total items fetched: ${allItems.length}`);

  // Deduplicate by title similarity
  const unique = [];
  for (const item of allItems) {
    const exists = unique.some(u =>
      u.title.toLowerCase() === item.title.toLowerCase() ||
      (u.title.length > 30 && item.title.length > 30 &&
       u.title.substring(0, 60) === item.title.substring(0, 60))
    );
    if (!exists) unique.push(item);
  }

  console.log(`[CA] After dedup: ${unique.length}`);

  // Filter for SSC relevance
  const relevant = unique.filter(item => {
    const tags = generateTags(item.title, item.body, item.category);
    return isSscRelevant(item.title, item.body, tags);
  });

  console.log(`[CA] SSC-relevant: ${relevant.length}`);

  // Group by date (prefer today)
  const today = new Date().toISOString().split('T')[0];
  const todayItems = relevant.filter(x => x.pubDate === today);
  const otherItems = relevant.filter(x => x.pubDate !== today);

  // Select final items: today first, then latest
  let finalItems = [...todayItems, ...otherItems].slice(0, TARGET_CARDS);

  // If still not enough, pad with latest unique
  if (finalItems.length < TARGET_CARDS) {
    const more = unique.filter(u => !finalItems.some(f => f.title === u.title));
    finalItems = [...finalItems, ...more].slice(0, TARGET_CARDS);
  }

  // Format as CA cards
  const cards = finalItems.map(item => ({
    title: item.title,
    body: item.body,
    tags: generateTags(item.title, item.body, item.category),
    source_url: item.link,
    category: item.category,
  }));

  // Preserve multi-day CA history from local file and live gh-pages feed
  const localDays = readExistingDaysLocal();
  const remoteDays = await fetchExistingDaysRemote();
  const mergedDays = mergeDaysHistory([remoteDays, localDays], today, cards);

  const output = {
    generated: new Date().toISOString(),
    days: mergedDays,
  };

  // Ensure data dir exists
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

  writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));
  console.log(`[CA] Wrote ${cards.length} cards for ${today} (${mergedDays.length} total days) to ${OUTPUT_FILE}`);
  console.log(`[CA] Generated: ${output.generated}`);
}

// Run
fetchAll().catch(e => {
  console.error('[CA] Fatal:', e);
  process.exit(1);
});