// Fetches Nepal news from multiple RSS sources, filters for Nepal share
// market, gold, and silver related news, extracts article images from
// og:image meta tags, and saves as data/nepali-news.json for the GitHub
// Pages app.

import { writeFileSync, mkdirSync } from 'node:fs';

const SOURCES = [
  {
    name: 'Nepalnews.com RSS',
    url: 'https://nepalnews.com/rss/',
  },
  {
    name: 'Kathmandu Post RSS',
    url: 'https://kathmandupost.com/rss/',
  },
];

const OUT_PATH = 'data/nepali-news.json';

// Keywords for Nepal share market, gold, and silver news.
// Includes English and Nepali (Devanagari) terms.
const MARKET_KEYWORDS = [
  // English
  'share', 'stock', 'stocks', 'nepse', 'nse', 'share market',
  'gold', 'silver', 'bullion', 'precious metal',
  'business', 'economy', 'economic', 'finance', 'financial',
  'bank', 'banking', 'invest', 'investment', 'trade', 'trading',
  'company', 'corporate', 'profit', 'loss', 'revenue', 'earnings',
  'dividend', 'ipo', 'bond', 'currency', 'rupee', 'dollar',
  'inflation', 'price', 'rate', 'market', 'hydropower',
  'remittance', 'export', 'import', 'industry', 'industrial',
  'agriculture', 'farm', 'tea', 'coffee', 'production',
  'manufacturing', 'tourism', 'hotel',
  // Nepali (Devanagari)
  'सुन',      // gold
  'चाँदी',    // silver
  'शेयर',     // share
  'बजार',     // market
  'ब्यापार',   // business/trade
  'अर्थतन्त्र', // economy
  'बैंक',      // bank
  'ब्याज',     // interest
  'किन्ते',    // buy
  'बेच्ने',    // sell
  'मूल्य',     // price
  'दर',        // rate
  'रुपैयाँ',   // rupee
  'डलर',      // dollar
  'हिट्रो पावर', // hydropower
  'रेषा',      // remittance
  'निर्यात',   // export
  'आयात',    // import
  'उद्योग',   // industry
  'कृषि',     // agriculture
  'पर्यटन',   // tourism
];

function stripTags(html) {
  if (!html) return '';
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMarketNews(item) {
  const text = (item.title + ' ' + item.description + ' ' + item.link).toLowerCase();
  return MARKET_KEYWORDS.some((kw) => text.includes(kw.toLowerCase()));
}

function parseRss(xmlText) {
  const items = [];
  const itemMatches = xmlText.match(/<item>([\s\S]*?)<\/item>/g);
  if (!itemMatches) return items;

  for (const item of itemMatches) {
    const title = stripTags(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
    const link = stripTags(item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
    const description = stripTags(item.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '');
    const pubDateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const pubDate = pubDateMatch ? pubDateMatch[1].trim() : null;

    if (!title || !link) continue;
    if (!isMarketNews({ title, description, link })) continue;

    items.push({ title, link, description, pubDate });
  }

  return items;
}

async function extractImageUrl(articleUrl) {
  try {
    const response = await fetch(articleUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'Accept': 'text/html' },
    });
    if (!response.ok) return null;
    const html = await response.text();

    // Try og:image first, then twitter:image
    const ogImage = html.match(
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i
    );
    if (ogImage) return ogImage[1];

    const twitterImage = html.match(
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i
    );
    if (twitterImage) return twitterImage[1];

    return null;
  } catch {
    return null;
  }
}

async function main() {
  const allItems = [];
  const seenLinks = new Set();

  for (const source of SOURCES) {
    try {
      const response = await fetch(source.url, {
        signal: AbortSignal.timeout(20000),
        headers: { 'Accept': 'application/rss+xml, application/xml, text/xml' },
      });
      if (!response.ok) {
        console.error('[' + source.name + '] RSS feed returned HTTP ' + response.status);
        continue;
      }
      const xmlText = await response.text();
      const items = parseRss(xmlText);

      for (const item of items) {
        if (seenLinks.has(item.link)) continue;
        seenLinks.add(item.link);

        // Extract image from article page.
        let imageUrl = null;
        try {
          imageUrl = await extractImageUrl(item.link);
        } catch {
          imageUrl = null;
        }

        allItems.push({ ...item, source: source.name, imageUrl });
        console.log('[' + source.name + '] ' + (imageUrl ? '✓' : '✗') + ' ' + item.title.slice(0, 60));

        // Small delay to be polite to the origin servers.
        await new Promise((resolve) => setTimeout(resolve, 300));
      }

      console.log('[' + source.name + '] fetched ' + items.length + ' matching articles');
    } catch (error) {
      console.error('[' + source.name + '] fetch failed:', error.message);
    }
  }

  // Sort by pubDate newest first.
  allItems.sort((a, b) => {
    const da = a.pubDate ? new Date(a.pubDate).getTime() : 0;
    const db = b.pubDate ? new Date(b.pubDate).getTime() : 0;
    return db - da;
  });

  const payload = {
    fetchedAt: new Date().toISOString(),
    sources: SOURCES.map((s) => s.name),
    count: allItems.length,
    articles: allItems,
  };

  mkdirSync('data', { recursive: true });
  writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
  console.log('Saved ' + allItems.length + ' articles to ' + OUT_PATH);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
