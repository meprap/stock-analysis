// Fetches Kathmandu Post RSS, filters for business/finance news,
// and saves as data/nepali-news.json for the GitHub Pages app.

import { writeFileSync, mkdirSync } from 'node:fs';

const RSS_URL = 'https://kathmandupost.com/rss/';
const OUT_PATH = 'data/nepali-news.json';

const BUSINESS_KEYWORDS = [
  'share', 'stock', 'stocks', 'nepse', 'nse', 'market', 'gold',
  'business', 'economy', 'economic', 'finance', 'financial', 'bank',
  'banking', 'invest', 'investment', 'trade', 'trading', 'company',
  'corporate', 'profit', 'loss', 'revenue', 'earnings', 'dividend',
  'ipo', 'bond', 'currency', 'rupee', 'dollar', 'inflation', 'price',
  'tourism', 'hotel', 'hydropower', 'energy', 'power', 'electricity',
  'remittance', 'export', 'import', 'trade', 'industry', 'industrial',
  'agriculture', 'farm', 'tea', 'coffee', 'production', 'manufacturing',
];

function stripTags(html) {
  if (!html) return '';
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isBusinessNews(item) {
  const text = (item.title + ' ' + item.description + ' ' + item.link).toLowerCase();
  return BUSINESS_KEYWORDS.some((kw) => text.includes(kw));
}

async function main() {
  const response = await fetch(RSS_URL, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    throw new Error('RSS feed returned HTTP ' + response.status);
  }
  const xmlText = await response.text();

  const items = [];
  const itemMatches = xmlText.match(/<item>([\s\S]*?)<\/item>/g);
  if (itemMatches) {
    for (const item of itemMatches) {
      const title = stripTags(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
      const link = stripTags(item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
      const description = stripTags(item.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '');

      if (!title || !link) continue;
      if (!isBusinessNews({ title, description, link })) continue;

      items.push({ title, link, description });
    }
  }

  const payload = {
    fetchedAt: new Date().toISOString(),
    source: 'Kathmandu Post RSS',
    sourceUrl: RSS_URL,
    count: items.length,
    articles: items,
  };

  mkdirSync('data', { recursive: true });
  writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
  console.log('Saved ' + items.length + ' articles to ' + OUT_PATH);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
