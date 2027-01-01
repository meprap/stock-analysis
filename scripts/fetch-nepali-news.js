// Fetches Nepal news from multiple RSS sources, filters for Nepal share
// market, gold, and silver related news, extracts article images from
// og:image meta tags, and saves as data/nepali-news.json for the GitHub
// Pages app.

import { writeFileSync, mkdirSync } from 'node:fs';

const SOURCES = [
  {
    name: 'Bizmandu RSS',
    url: 'https://bizmandu.com/feed',
  },
  {
    name: 'Clickmandu RSS',
    url: 'https://clickmandu.com/feed',
  },
  {
    name: 'Onlinekhabar RSS',
    url: 'https://www.onlinekhabar.com/feed',
  },
  {
    name: 'Nepalnews.com RSS',
    url: 'https://nepalnews.com/rss/',
  },
  {
    name: 'Kathmandu Post RSS',
    url: 'https://kathmandupost.com/rss/',
  },
  {
    name: 'Google News (NEPSE)',
    url: 'https://news.google.com/rss/search?q=NEPSE+OR+%22share+market%22+Nepal+when:12h&hl=en-US&gl=NP&ceid=NP:en',
    isGoogleNews: true,
  },
  {
    name: 'Google News (Gold/Silver)',
    url: 'https://news.google.com/rss/search?q=gold+OR+silver+price+Nepal+when:12h&hl=en-US&gl=NP&ceid=NP:en',
    isGoogleNews: true,
  },
];

const OUT_PATH = 'data/nepali-news.json';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const FUTURE_SKEW_MS = 5 * 60 * 1000;

// Keywords strictly for Nepal share market and gold/silver (bullion) news.
// Includes English and Nepali (Devanagari) terms.
const MARKET_KEYWORDS = [
  // Share Market (English)
  'nepse', 'nepal stock exchange', 'share market', 'stock market', 'stock exchange',
  'stock trading', 'stocks', 'ipo', 'fpo', 'dividend', 'bonus share', 'right share',
  'rights share', 'securities', 'sebon', 'cdsc', 'meroshare', 'broker', 'equity market',
  'listed company', 'market capitalization', 'circuit breaker', 'floor sheet',
  // Gold & Silver (English)
  'gold', 'silver', 'bullion', 'precious metal', 'fine gold', 'tejabi gold',
  'fenegosida', 'tola',
  // Share Market (Nepali / Devanagari)
  'शेयर बजार',   // share market
  'सेयर बजार',   // share market (alt spelling)
  'नेप्से',      // NEPSE
  'सेबोन',       // SEBON
  'आइपिओ',       // IPO
  'आईपीओ',       // IPO
  'एफपिओ',       // FPO
  'लाभांश',      // dividend
  'बोनस शेयर',   // bonus share
  'बोनस सेयर',   // bonus share (alt)
  'हकप्रद',      // right share
  'धितोपत्र',    // securities
  'ब्रोकर',      // broker
  // Gold & Silver (Nepali / Devanagari)
  'सुनचाँदी',    // gold & silver
  'सुनको मूल्य', // gold price
  'सुनको भाउ',   // gold rate
  'सुन र चाँदी', // gold and silver
  'चाँदीको मूल्य', // silver price
  'चाँदी',       // silver
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(text, keyword) {
  const kw = keyword.toLowerCase();
  // Use word boundaries for ASCII/English keywords so e.g. "nse" doesn't match "conservation".
  if (/^[\x00-\x7F]+$/.test(kw)) {
    return new RegExp('\\b' + escapeRegex(kw) + '\\b', 'i').test(text);
  }
  return text.includes(kw);
}

function isWithinLast12Hours(pubDate, now = Date.now()) {
  if (!pubDate) return false;
  const ts = new Date(pubDate).getTime();
  if (Number.isNaN(ts)) return false;
  const age = now - ts;
  return age <= MAX_AGE_MS && ts <= now + FUTURE_SKEW_MS;
}

function stripTags(html) {
  if (!html) return '';
  return String(html)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#8217;|&#x2019;/g, '’')
    .replace(/&#8216;|&#x2018;/g, '‘')
    .replace(/&#8220;|&#x201C;/g, '“')
    .replace(/&#8221;|&#x201D;/g, '”')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMarketNews(item, isGoogleNews = false) {
  let cleanTitle = item.title || '';
  if (isGoogleNews) {
    // Strip trailing " - Publisher Name" so e.g. "Petrol price - NEPSE Trading" doesn't match "nepse".
    cleanTitle = cleanTitle.replace(/\s+-\s+[^-]+$/, '');
  }
  const text = (cleanTitle + ' ' + (item.description || '')).toLowerCase();
  return MARKET_KEYWORDS.some((kw) => matchesKeyword(text, kw));
}

function extractRssImage(itemXml) {
  const mediaMatch = itemXml.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch && mediaMatch[1]) return mediaMatch[1].trim();

  const enclosureMatch = itemXml.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i);
  if (enclosureMatch && enclosureMatch[1]) return enclosureMatch[1].trim();

  const imgMatch = itemXml.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1]) return imgMatch[1].trim();

  return null;
}

function parseRss(xmlText, source) {
  const items = [];
  const itemMatches = xmlText.match(/<item>([\s\S]*?)<\/item>/g);
  if (!itemMatches) return items;

  for (const item of itemMatches) {
    const title = stripTags(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
    const link = stripTags(item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
    const description = stripTags(item.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '');
    const rssImageUrl = extractRssImage(item);
    const itemSource = stripTags(item.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '');
    const rawDate =
      item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] ||
      item.match(/<dc:date>([\s\S]*?)<\/dc:date>/i)?.[1] ||
      item.match(/<published>([\s\S]*?)<\/published>/i)?.[1] ||
      item.match(/<updated>([\s\S]*?)<\/updated>/i)?.[1] ||
      '';
    const pubDate = stripTags(rawDate) || null;

    if (!title || !link) continue;
    // Strip trailing publisher name on Google News titles before matching keywords.
    if (!isMarketNews({ title, description, link }, Boolean(source && source.isGoogleNews))) continue;

    items.push({
      title,
      link,
      description,
      pubDate,
      rssImageUrl,
      sourceName: (source && source.isGoogleNews && itemSource) ? itemSource : (source ? source.name : 'Nepal News'),
    });
  }

  return items;
}

function resolveImageUrl(rawUrl, baseUrl) {
  if (!rawUrl) return null;
  const cleaned = rawUrl.trim();
  if (!cleaned) return null;
  try {
    return new URL(cleaned, baseUrl).href;
  } catch {
    return null;
  }
}

function extractPublishedTime(html) {
  const metaPatterns = [
    /<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']article:published_time["']/i,
    /<meta[^>]+property=["']og:published_time["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:published_time["']/i,
    /<meta[^>]+name=["']pubdate["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']pubdate["']/i,
    /"datePublished"\s*:\s*"([^"]+)"/i,
    /<time[^>]+datetime=["']([^"']+)["']/i,
  ];

  for (const pattern of metaPatterns) {
    const match = html.match(pattern);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (!Number.isNaN(new Date(candidate).getTime())) {
        return candidate;
      }
    }
  }
  return null;
}

async function extractArticleMeta(articleUrl) {
  try {
    const response = await fetch(articleUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { 'Accept': 'text/html' },
    });
    if (!response.ok) return { imageUrl: null, publishedTime: null };
    const html = await response.text();

    // Try og:image (either attribute order), then twitter:image (either order)
    const imagePatterns = [
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
    ];

    let imageUrl = null;
    for (const pattern of imagePatterns) {
      const match = html.match(pattern);
      if (match && match[1]) {
        const resolved = resolveImageUrl(match[1], articleUrl);
        if (resolved) {
          imageUrl = resolved;
          break;
        }
      }
    }

    const publishedTime = extractPublishedTime(html);
    return { imageUrl, publishedTime };
  } catch {
    return { imageUrl: null, publishedTime: null };
  }
}

async function main() {
  const now = Date.now();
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
      const items = parseRss(xmlText, source);
      let keptCount = 0;

      for (const item of items) {
        if (seenLinks.has(item.link)) continue;
        seenLinks.add(item.link);

        // Skip early if RSS already gave a date outside the past 12 hours.
        if (item.pubDate && !isWithinLast12Hours(item.pubDate, now)) {
          continue;
        }

        // Extract image (and publish date fallback) from article page.
        // Skip fetching Google News redirect URLs; they rarely expose og:image.
        const meta = source.isGoogleNews
          ? { imageUrl: null, publishedTime: null }
          : await extractArticleMeta(item.link);
        const pubDate = item.pubDate || meta.publishedTime;
        const imageUrl = meta.imageUrl || item.rssImageUrl || null;

        // Enforce past-12-hours window.
        if (!isWithinLast12Hours(pubDate, now)) {
          console.log('[' + source.name + '] skipped (older than 12h or undated): ' + item.title.slice(0, 60));
          if (!source.isGoogleNews) await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }

        allItems.push({
          title: item.title,
          link: item.link,
          description: item.description,
          pubDate,
          source: item.sourceName,
          imageUrl,
        });
        keptCount += 1;
        console.log('[' + item.sourceName + '] ' + (imageUrl ? '✓' : '✗') + ' ' + item.title.slice(0, 60));

        // Small delay to be polite to the origin servers.
        if (!source.isGoogleNews) await new Promise((resolve) => setTimeout(resolve, 300));
      }

      console.log('[' + source.name + '] kept ' + keptCount + '/' + items.length + ' articles within past 12h');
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
