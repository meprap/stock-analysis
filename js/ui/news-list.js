// News listing page: fetches the Kathmandu Post RSS feed, filters for
// business/finance/share/gold related items, and renders them as cards.
// Article data is stored in sessionStorage so the detail page can render
// it without cross-origin fetch issues.

const RSS_URL = 'https://kathmandupost.com/rss/';
const SESSION_KEY = 'nepse-news-articles';
const RETRY_ALERT_ID = 'js-retry-alert';
const GRID_ID = 'news-grid';
const EMPTY_ID = 'news-empty';
const COUNT_ID = 'news-count';
const UPDATED_ID = 'news-updated';
const REFRESH_ID = 'js-news-refresh';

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

let articleStore = {};

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseDate(dateString) {
  if (!dateString) return null;
  const d = new Date(dateString);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDate(date) {
  if (!date) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu',
    dateStyle: 'medium',
  }).format(date);
}

function isBusinessNews(item) {
  const text = (item.title + ' ' + item.description + ' ' + item.link).toLowerCase();
  return BUSINESS_KEYWORDS.some((kw) => text.includes(kw));
}

function parseRss(xmlText) {
  const items = [];
  const itemMatches = xmlText.match(/<item>([\s\S]*?)<\/item>/g);
  if (!itemMatches) return items;

  for (const item of itemMatches) {
    const title = item.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || '';
    const link = item.match(/<link>([\s\S]*?)<\/link>/)?.[1]?.trim() || '';
    const description = item.match(/<description>([\s\S]*?)<\/description>/)?.[1]?.trim() || '';
    const pubDateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const pubDate = pubDateMatch ? parseDate(pubDateMatch[1].trim()) : null;

    if (!title || !link) continue;

    items.push({ title, link, description, pubDate });
  }

  return items.filter(isBusinessNews);
}

function loadArticleStore() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) articleStore = JSON.parse(raw);
  } catch {
    articleStore = {};
  }
}

function saveArticleStore() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(articleStore));
  } catch {
    // Ignore quota errors.
  }
}

function registerArticle(item) {
  const id = String(Date.now()) + '-' + String(Math.floor(Math.random() * 10000));
  articleStore[id] = { ...item, pubDate: item.pubDate ? item.pubDate.toISOString() : null };
  saveArticleStore();
  return id;
}

function renderNewsCard(item, id) {
  const date = formatDate(item.pubDate);
  const desc = escapeHtml(item.description) || 'No description available.';
  return (
    '<article class="c-news-card" role="link" aria-label="' +
      escapeHtml(item.title) + '" tabindex="0" data-article-id="' +
      escapeHtml(id) + '">' +
      '<div class="c-news-card__body">' +
        '<div class="c-news-card__meta">' +
          '<span class="c-news-card__source">Kathmandu Post</span>' +
          '<span class="c-news-card__date">' + escapeHtml(date) + '</span>' +
        '</div>' +
        '<h3 class="c-news-card__title">' + escapeHtml(item.title) + '</h3>' +
        '<p class="c-news-card__description">' + desc + '</p>' +
      '</div>' +
    '</article>'
  );
}

function renderNewsList(items) {
  const grid = document.getElementById(GRID_ID);
  const empty = document.getElementById(EMPTY_ID);
  const countEl = document.getElementById(COUNT_ID);
  const updatedEl = document.getElementById(UPDATED_ID);

  if (!grid) return;

  if (!items || items.length === 0) {
    grid.hidden = true;
    if (empty) empty.hidden = false;
    if (countEl) countEl.textContent = '0 articles';
    if (updatedEl) updatedEl.textContent = '';
    return;
  }

  grid.hidden = false;
  if (empty) empty.hidden = true;

  // Sort by date newest first.
  const sorted = [...items].sort((a, b) => {
    const da = a.pubDate ? a.pubDate.getTime() : 0;
    const db = b.pubDate ? b.pubDate.getTime() : 0;
    return db - da;
  });

  const entries = sorted.map((item) => {
    const id = registerArticle(item);
    return { item, id };
  });

  grid.innerHTML = entries.map((e) => renderNewsCard(e.item, e.id)).join('');

  if (countEl) countEl.textContent = entries.length + ' articles';
  const latest = entries[0];
  if (updatedEl && latest.item.pubDate) {
    updatedEl.textContent = 'Latest: ' + formatDate(latest.item.pubDate);
  }

  // Make cards clickable — open detail page with the article ID.
  const cards = Array.prototype.slice.call(grid.querySelectorAll('.c-news-card'));
  cards.forEach(function setupCard(card, index) {
    const entry = entries[index];
    card.addEventListener('click', function () {
      window.location.href = 'news-detail.html?id=' + entry.id;
    });
    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        window.location.href = 'news-detail.html?id=' + entry.id;
      }
    });
  });
}

function showRetryAlert(show) {
  const alert = document.getElementById(RETRY_ALERT_ID);
  if (alert) alert.hidden = !show;
}

function hideRetryAlert() {
  showRetryAlert(false);
}

async function fetchNews() {
  hideRetryAlert();
  const refreshBtn = document.getElementById(REFRESH_ID);
  if (refreshBtn) refreshBtn.disabled = true;

  try {
    const response = await fetch(RSS_URL, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('RSS feed returned HTTP ' + response.status);
    const xmlText = await response.text();
    const items = parseRss(xmlText);
    renderNewsList(items);
  } catch (error) {
    console.error('[news] fetch failed:', error);
    showRetryAlert(true);
    const grid = document.getElementById(GRID_ID);
    const empty = document.getElementById(EMPTY_ID);
    const countEl = document.getElementById(COUNT_ID);
    if (grid) grid.hidden = true;
    if (empty) empty.hidden = false;
    if (countEl) countEl.textContent = '0 articles';
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

export function initNews() {
  loadArticleStore();

  const refreshBtn = document.getElementById(REFRESH_ID);
  const retryBtn = document.querySelector('.js-retry');

  if (refreshBtn) {
    refreshBtn.addEventListener('click', fetchNews);
  }

  if (retryBtn) {
    retryBtn.addEventListener('click', fetchNews);
  }

  fetchNews();
}
