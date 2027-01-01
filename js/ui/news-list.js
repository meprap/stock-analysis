// News listing page: fetches business/finance news from a same-origin
// JSON file (updated hourly by GitHub Actions), with fallbacks to
// sessionStorage and a static mock.

const NEWS_JSON_URL = 'data/nepali-news.json?t=' + Date.now();
const SESSION_KEY = 'nepse-news-articles';
const RETRY_ALERT_ID = 'js-retry-alert';
const GRID_ID = 'news-grid';
const EMPTY_ID = 'news-empty';
const COUNT_ID = 'news-count';
const UPDATED_ID = 'news-updated';
const REFRESH_ID = 'js-news-refresh';

const MOCK_ARTICLES = [
  {
    title: 'NEPSE index crosses 2,600 as banking shares lead rally',
    link: 'https://kathmandupost.com/money/2027/01/01/nepse-index-crosses-2600',
    description: 'The Nepal Stock Exchange index gained over 100 points on Tuesday as banking and finance shares led the market rally.',
    source: 'Kathmandu Post',
    pubDate: new Date().toISOString(),
  },
  {
    title: 'Gold price hits new record in Nepal market',
    link: 'https://kathmandupost.com/money/2027/01/01/gold-price-record-nepal',
    description: 'Fine gold prices reached an all-time high in the Nepali market on Wednesday, driven by strong festive demand.',
    source: 'Kathmandu Post',
    pubDate: new Date().toISOString(),
  },
  {
    title: 'Hydropower sector attracts record foreign investment',
    link: 'https://kathmandupost.com/money/2027/01/01/hydropower-foreign-investment',
    description: "Nepal's hydropower sector has attracted record foreign direct investment in the first half of the fiscal year.",
    source: 'Kathmandu Post',
    pubDate: new Date().toISOString(),
  },
];

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(dateString) {
  if (!dateString) return 'Date unavailable';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu',
    dateStyle: 'medium',
  }).format(d);
}

function loadArticleStore() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse errors.
  }
  return null;
}

function saveArticleStore(store) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors.
  }
}

function renderNewsCard(article, index) {
  const date = formatDate(article.pubDate);
  const desc = escapeHtml(article.description) || 'No description available.';
  return (
    '<article class="c-news-card" role="link" aria-label="' +
      escapeHtml(article.title) + '" tabindex="0" data-article-index="' +
      index + '">' +
      '<div class="c-news-card__body">' +
        '<div class="c-news-card__meta">' +
          '<span class="c-news-card__source">' + escapeHtml(article.source || 'Nepal News') + '</span>' +
          '<span class="c-news-card__date">' + escapeHtml(date) + '</span>' +
        '</div>' +
        '<h3 class="c-news-card__title">' + escapeHtml(article.title) + '</h3>' +
        '<p class="c-news-card__description">' + desc + '</p>' +
      '</div>' +
    '</article>'
  );
}

function renderNewsList(articles) {
  const grid = document.getElementById(GRID_ID);
  const empty = document.getElementById(EMPTY_ID);
  const countEl = document.getElementById(COUNT_ID);
  const updatedEl = document.getElementById(UPDATED_ID);

  if (!grid) return;

  if (!articles || articles.length === 0) {
    grid.hidden = true;
    if (empty) empty.hidden = false;
    if (countEl) countEl.textContent = '0 articles';
    if (updatedEl) updatedEl.textContent = '';
    return;
  }

  grid.hidden = false;
  if (empty) empty.hidden = true;

  // Store articles in sessionStorage for the detail page.
  const store = { articles, fetchedAt: new Date().toISOString() };
  saveArticleStore(store);

  grid.innerHTML = articles.map((article, index) => renderNewsCard(article, index)).join('');

  if (countEl) countEl.textContent = articles.length + ' articles';
  if (updatedEl && articles[0].pubDate) {
    updatedEl.textContent = 'Latest: ' + formatDate(articles[0].pubDate);
  } else if (updatedEl) {
    updatedEl.textContent = 'Updated ' + formatDate(store.fetchedAt);
  }

  // Make cards clickable — open the detail page for this article.
  const cards = Array.prototype.slice.call(grid.querySelectorAll('.c-news-card'));
  cards.forEach(function setupCard(card, index) {
    const article = articles[index];
    card.addEventListener('click', function () {
      window.location.href = 'news-detail.html?index=' + index;
    });
    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        window.location.href = 'news-detail.html?index=' + index;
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

  // Try 1: same-origin JSON (no CORS issues).
  try {
    const response = await fetch(NEWS_JSON_URL, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('News JSON returned HTTP ' + response.status);
    const payload = await response.json();
    const articles = Array.isArray(payload.articles) ? payload.articles : [];
    if (articles.length > 0) {
      renderNewsList(articles);
      return;
    }
    throw new Error('No articles in news JSON');
  } catch (error) {
    console.error('[news] JSON fetch failed:', error.message);
  }

  // Try 2: sessionStorage cache.
  try {
    const store = loadArticleStore();
    const articles = Array.isArray(store.articles) ? store.articles : [];
    if (articles.length > 0) {
      renderNewsList(articles);
      return;
    }
  } catch {
    // Ignore.
  }

  // Try 3: static mock fallback.
  try {
    renderNewsList(MOCK_ARTICLES);
    saveArticleStore({ articles: MOCK_ARTICLES, fetchedAt: new Date().toISOString() });
  } catch (error) {
    console.error('[news] mock render failed:', error);
    showRetryAlert(true);
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

export function initNews() {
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

// Auto-initialize when the module loads.
initNews();

// Expose for debugging.
if (typeof window !== 'undefined') {
  window.initNews = initNews;
}
