import Parser from 'rss-parser';
import { format, subDays } from 'date-fns';
import fs from 'fs';
import path from 'path';

const parser = new Parser({
  // Handle malformed XML from PIB
  normalize: true,
});

const SOURCES = [
  // PIB - main feed (sometimes has encoding issues)
  { name: 'PIB', url: 'https://pib.gov.in/RssMain.aspx', category: 'govt' },
  // PRS Legislative - check current URL
  { name: 'PRS', url: 'https://prsindia.org/rss.xml', category: 'legislative' },
  // Ministry-specific feeds - these often change, so we'll try common patterns
  { name: 'PIB-Finance', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Finance', category: 'economy' },
  { name: 'PIB-Health', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Health%20and%20Family%20Welfare', category: 'health' },
  { name: 'PIB-Education', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Education', category: 'education' },
  { name: 'PIB-Agriculture', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Agriculture%20and%20Farmers%20Welfare', category: 'agriculture' },
  { name: 'PIB-Science', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Science%20and%20Technology', category: 'science' },
  { name: 'PIB-Defence', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Defence', category: 'defence' },
  { name: 'PIB-Home', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20Home%20Affairs', category: 'home' },
  { name: 'PIB-External', url: 'https://pib.gov.in/RssMinistry.aspx?Ministry=Ministry%20of%20External%20Affairs', category: 'external' },
  // Add reliable backup sources
  { name: 'The Hindu - National', url: 'https://www.thehindu.com/news/national/feeder/default.rss', category: 'national' },
  { name: 'Indian Express - India', url: 'https://indianexpress.com/section/india/feed/', category: 'national' },
  { name: 'PIB - All', url: 'https://pib.gov.in/Pressreleaseshare.aspx', category: 'govt' },
];

const RELEVANT_KEYWORDS = [
  'scheme', 'mission', 'yojana', 'policy', 'bill', 'act', 'amendment',
  'budget', 'economic', 'gdp', 'inflation', 'export', 'import', 'trade',
  'health', 'education', 'skill', 'employment', 'rural', 'urban',
  'infrastructure', 'railway', 'highway', 'port', 'airport', 'digital',
  'science', 'technology', 'research', 'satellite', 'isro', 'drdo',
  'defence', 'security', 'border', 'maritime', 'navy', 'air force',
  'agriculture', 'farmer', 'crop', 'msp', 'procurement', 'fertiliser',
  'environment', 'climate', 'renewable', 'solar', 'wind', 'hydrogen',
  'space', 'launch', 'chandrayaan', 'gaganyaan', 'aditya',
  'award', 'padma', 'bharat ratna', 'nobel', 'unesco', 'world heritage',
  'summit', 'g20', 'brics', 'quad', 'india', 'bilateral', 'mou',
  'census', 'population', 'literacy', 'poverty', 'hdi', 'index',
  'court', 'supreme court', 'high court', 'judgment', 'order',
  'commission', 'committee', 'report', 'recommendation',
  'ministry', 'department', 'authority', 'regulator', 'tribunal',
];

function isRelevant(text) {
  const lower = text.toLowerCase();
  return RELEVANT_KEYWORDS.some(k => lower.includes(k));
}

function cleanText(text) {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/gi, '')  // strip HTML entities
    .replace(/\s+/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .trim();
}

function extractTitle(item) {
  const title = cleanText(item.title || '');
  const parts = title.split(' - ');
  return parts.length > 1 ? parts.slice(1).join(' - ') : title;
}

function extractBody(item) {
  const content = item.content || item.contentSnippet || item.summary || '';
  return cleanText(content).slice(0, 500);
}

async function fetchSource(source) {
  try {
    const feed = await parser.parseURL(source.url);
    const items = [];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 14);

    for (const item of feed.items) {
      const pubDate = item.pubDate ? new Date(item.pubDate) : new Date();
      if (pubDate < cutoff) continue;

      const title = extractTitle(item);
      const body = extractBody(item);
      const text = `${title} ${body}`;

      if (!isRelevant(text)) continue;
      if (title.length < 10 || body.length < 20) continue;

      items.push({
        title,
        body,
        tags: [source.category],
        source_url: item.link,
        date: new Date(pubDate).toISOString().split('T')[0],
      });
    }
    console.log(`  ${source.name}: ${items.length} relevant items`);
    return items;
  } catch (e) {
    console.error(`  ${source.name} failed:`, e.message);
    return [];
  }
}

function deduplicate(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function groupByDate(items) {
  const map = new Map();
  for (const item of items) {
    const day = item.date;
    if (!map.has(day)) map.set(day, { date: day, cards: [] });
    map.get(day).cards.push({
      title: item.title,
      body: item.body,
      tags: item.tags,
      source_url: item.source_url,
    });
  }
  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
}

async function main() {
  console.log('Fetching sources...');
  const allItems = [];
  for (const source of SOURCES) {
    const items = await fetchSource(source);
    allItems.push(...items);
  }

  console.log(`Total before dedup: ${allItems.length}`);
  const unique = deduplicate(allItems);
  console.log(`After dedup: ${unique.length}`);

  const days = groupByDate(unique);

  const output = {
    generated: new Date().toISOString(),
    days: days.slice(0, 30),
  };

  const json = JSON.stringify(output, null, 2);

  // 1. For app bundle
  const appPath = path.resolve('../assets/data/current_affairs.json');
  fs.writeFileSync(appPath, json);
  console.log(`Written to ${appPath}`);

  // 2. For GitHub Pages
  const publicPath = path.resolve('./current_affairs.json');
  fs.writeFileSync(publicPath, json);
  console.log(`Written to ${publicPath}`);

  console.log('Done.');
}

main();