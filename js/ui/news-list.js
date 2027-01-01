// News listing page with portal layout:
// - Hero / featured story (first article)
// - Category sections (Share Market, Gold & Silver, Economy, Markets)
// - All stories grid
// - Category pill filtering
// Data comes from same-origin JSON (updated hourly by GitHub Actions).

const NEWS_JSON_URL = 'data/nepali-news.json?t=' + Date.now();
const SESSION_KEY = 'nepse-news-articles';
const RETRY_ALERT_ID = 'js-retry-alert';
const GRID_ID = 'news-grid';
const EMPTY_ID = 'news-empty';
const COUNT_ID = 'news-count';
const UPDATED_ID = 'news-updated';
const REFRESH_ID = 'js-news-refresh';
const HERO_TITLE_ID = 'news-hero-title';
const HERO_EXCERPT_ID = 'news-hero-excerpt';
const HERO_DATE_ID = 'news-hero-date';
const HERO_IMAGE_ID = 'news-hero-image';
const HERO_LINK_ID = 'news-hero-link';
const CATEGORY_GRID_ID = 'news-category-grid';
const LIST_SUBTITLE_ID = 'news-list-subtitle';

const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const FUTURE_SKEW_MS = 5 * 60 * 1000;

// Only Nepali share market and gold/silver categories.
// Priority order matters: each article is assigned to its first matching category only.
const CATEGORIES = [
  {
    key: 'gold-silver',
    label: 'Gold & Silver',
    keywords: [
      'gold', 'silver', 'bullion', 'precious metal', 'fine gold', 'tejabi gold',
      'fenegosida', 'tola',
      'सुनचाँदी', 'सुनको मूल्य', 'सुनको भाउ', 'सुन र चाँदी', 'चाँदीको मूल्य', 'चाँदी',
    ],
  },
  {
    key: 'share-market',
    label: 'Share Market',
    keywords: [
      'nepse', 'nepal stock exchange', 'share market', 'stock market', 'stock exchange',
      'stock trading', 'stocks', 'ipo', 'fpo', 'dividend', 'bonus share', 'right share',
      'rights share', 'securities', 'sebon', 'cdsc', 'meroshare', 'broker', 'equity market',
      'listed company', 'market capitalization', 'circuit breaker', 'floor sheet',
      'शेयर बजार', 'सेयर बजार', 'नेप्से', 'सेबोन',
      'आइपिओ', 'आईपीओ', 'एफपिओ', 'लाभांश', 'बोनस शेयर', 'बोनस सेयर',
      'हकप्रद', 'धितोपत्र', 'ब्रोकर',
    ],
  },
];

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
    title: 'Silver remains stable amid global cues',
    link: 'https://nepalnews.com/2027/01/01/gold-prices-fall-slightly-silver-remains-stable/',
    description: 'Silver prices held steady in the Nepali bullion market on Thursday as international cues remained mixed.',
    source: 'Nepalnews.com',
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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(text, keyword) {
  const kw = keyword.toLowerCase();
  if (/^[\x00-\x7F]+$/.test(kw)) {
    return new RegExp('\\b' + escapeRegex(kw) + '\\b', 'i').test(text);
  }
  return text.includes(kw);
}

function isWithinLast12Hours(pubDate, now = Date.now()) {
  if (!pubDate) return false;
  const ts = new Date(pubDate).getTime();
  if (Number.isNaN(ts)) return false;
  return now - ts <= MAX_AGE_MS && ts <= now + FUTURE_SKEW_MS;
}

function filterRecentArticles(articles, now = Date.now()) {
  if (!Array.isArray(articles)) return [];
  return articles.filter((a) => {
    if (!a || !isWithinLast12Hours(a.pubDate, now)) return false;
    return CATEGORIES.some((cat) => matchesCategory(a, cat));
  });
}

function matchesCategory(article, category) {
  const cleanTitle = String(article.title || '').replace(/\s+-\s+[^-]+$/, '');
  const text = (cleanTitle + ' ' + (article.description || '')).toLowerCase();
  return category.keywords.some((kw) => matchesKeyword(text, kw));
}

function categorizeArticles(articles) {
  const categorized = {};
  CATEGORIES.forEach((cat) => {
    categorized[cat.key] = [];
  });

  // Assign each article exclusively to the first matching category (in priority order).
  for (const article of articles) {
    for (const cat of CATEGORIES) {
      if (matchesCategory(article, cat)) {
        categorized[cat.key].push(article);
        break;
      }
    }
  }
  return categorized;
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

function imagePlaceholderClasses(articleIndex, total) {
  // Use article index to pick a subtle color variant via inline style
  const hue = (articleIndex * 37) % 360;
  return `c-news-image-placeholder c-news-image-placeholder--card`;
}

function renderHero(article) {
  const titleEl = document.getElementById(HERO_TITLE_ID);
  const excerptEl = document.getElementById(HERO_EXCERPT_ID);
  const dateEl = document.getElementById(HERO_DATE_ID);
  const imageEl = document.getElementById(HERO_IMAGE_ID);
  const linkEl = document.getElementById(HERO_LINK_ID);

  if (titleEl) titleEl.textContent = escapeHtml(article.title || 'Untitled');
  if (excerptEl) {
    excerptEl.textContent = escapeHtml(article.description || 'No description available.');
  }
  if (dateEl) dateEl.textContent = formatDate(article.pubDate);
  if (imageEl) {
    const imageUrl = article.imageUrl;
    imageEl.innerHTML = imageUrl
      ? '<div class="c-news-image-placeholder c-news-image-placeholder--hero" style="--hue:' +
        ((articleIndex(article) * 37) % 360) +
        'deg;display:none;"></div>' +
        '<img src="' +
        escapeHtml(imageUrl) +
        '" alt="' +
        escapeHtml(article.title) +
        '" class="c-news-hero__image-img" loading="eager" onerror="this.style.display=\'none\';var p=this.previousElementSibling;if(p)p.style.display=\'block\';">'
      : '<div class="c-news-image-placeholder c-news-image-placeholder--hero" style="--hue:' +
        ((articleIndex(article) * 37) % 360) +
        'deg"></div>';
  }
  if (linkEl && article.link) {
    linkEl.href = 'news-detail.html?index=0';
  }
}

// articleIndex is used for placeholder color variation; stored on the article object.
function articleIndex(article) {
  return Number(article.__index) || 0;
}

function renderCategorySection(category, articles) {
  const topArticles = articles.slice(0, 4);
  const storiesHtml = topArticles
    .map(
      (article, i) =>
        '<a href="news-detail.html?index=' +
        escapeHtml(article.__index) +
        '" class="c-news-category-story">' +
        '<div class="c-news-category-story__image">' +
        (article.imageUrl
          ? '<div class="c-news-image-placeholder" style="aspect-ratio: 4 / 3; --hue:' +
            ((article.__index * 37) % 360) +
            'deg;display:none;"></div>' +
            '<img src="' +
            escapeHtml(article.imageUrl) +
            '" alt="' +
            escapeHtml(article.title) +
            '" class="c-news-category-image-img" loading="lazy" onerror="this.style.display=\'none\';var p=this.previousElementSibling;if(p)p.style.display=\'block\';">'
          : '<div class="c-news-image-placeholder" style="aspect-ratio: 4 / 3; --hue:' +
            ((article.__index * 37) % 360) +
            'deg"></div>') +
        '</div>' +
        '<div class="c-news-category-story__body">' +
        '<h4 class="c-news-category-story__title">' +
        escapeHtml(article.title) +
        '</h4>' +
        '<div class="c-news-category-story__meta">' +
        '<span class="c-news-card__source">' +
        escapeHtml(article.source || 'Nepal News') +
        '</span>' +
        '<span class="c-news-card__date">' +
        escapeHtml(formatDate(article.pubDate)) +
        '</span>' +
        '</div>' +
        '</div>' +
        '</a>'
    )
    .join('');

  const badgeColorClass = (() => {
    switch (category.key) {
      case 'share-market': return 'c-news-detail__badge--share-market';
      case 'gold-silver': return 'c-news-detail__badge--gold-silver';
      case 'economy': return 'c-news-detail__badge--economy';
      case 'markets': return 'c-news-detail__badge--markets';
      default: return '';
    }
  })();

  return (
    '<section class="c-news-category-section">' +
    '<div class="c-news-category__header">' +
    '<h3 class="c-news-category__title">' +
    escapeHtml(category.label) +
    '</h3>' +
    '<a href="#" class="c-news-category__view-all">View all →</a>' +
    '</div>' +
    '<div class="c-news-category__stories">' +
    storiesHtml +
    '</div>' +
    '</section>'
  );
}

function renderStoryCard(article, index) {
  const date = formatDate(article.pubDate);
  const desc = escapeHtml(article.description) || 'No description available.';
  const hue = (article.__index * 37) % 360;
  const imageUrl = article.imageUrl;
  return (
    '<article class="c-news-card" role="link" aria-label="' +
      escapeHtml(article.title) + '" tabindex="0" data-article-index="' +
      index + '">' +
      '<div class="c-news-card__image">' +
      (imageUrl
        ? '<div class="c-news-image-placeholder" style="aspect-ratio: 16 / 9; --hue:' +
          hue +
          'deg;display:none;"></div>' +
          '<img src="' +
          escapeHtml(imageUrl) +
          '" alt="' +
          escapeHtml(article.title) +
          '" class="c-news-card-image-img" loading="lazy" onerror="this.style.display=\'none\';var p=this.previousElementSibling;if(p)p.style.display=\'block\';">'
        : '<div class="c-news-image-placeholder" style="aspect-ratio: 16 / 9; --hue:' +
          hue +
          'deg"></div>') +
      '</div>' +
      '<div class="c-news-card__body">' +
        '<div class="c-news-card__meta">' +
          '<span class="c-news-card__source">' + escapeHtml(article.source || 'Nepal News') + '</span>' +
          '<span class="c-news-card__date">' + escapeHtml(date) + '</span>' +
        '</div>' +
        '<h3 class="c-news-card__title">' + escapeHtml(article.title) + '</h3>' +
        '<p class="c-news-card__excerpt">' + desc + '</p>' +
      '</div>' +
    '</article>'
  );
}

function renderNewsList(articles) {
  const grid = document.getElementById(GRID_ID);
  const empty = document.getElementById(EMPTY_ID);
  const countEl = document.getElementById(COUNT_ID);
  const updatedEl = document.getElementById(UPDATED_ID);
  const heroTitleEl = document.getElementById(HERO_TITLE_ID);
  const categoryGridEl = document.getElementById(CATEGORY_GRID_ID);
  const listSubtitleEl = document.getElementById(LIST_SUBTITLE_ID);

  if (!grid) return;

  if (!articles || articles.length === 0) {
    grid.hidden = true;
    if (empty) empty.hidden = false;
    if (countEl) countEl.textContent = '0 articles';
    if (updatedEl) updatedEl.textContent = '';
    if (heroTitleEl) heroTitleEl.textContent = 'No featured story';
    if (categoryGridEl) categoryGridEl.innerHTML = '';
    if (listSubtitleEl) listSubtitleEl.textContent = '';
    return;
  }

  grid.hidden = false;
  if (empty) empty.hidden = true;

  // Assign __index based on position for consistent placeholder colors.
  const indexed = articles.map((article, i) => ({ ...article, __index: i }));

  // Store for detail page.
  const store = { articles: indexed, fetchedAt: new Date().toISOString() };
  saveArticleStore(store);

  // Hero = first article.
  const featured = indexed[0];
  renderHero(featured);

  // Categorize rest (excluding featured).
  const rest = indexed.slice(1);
  const categorized = categorizeArticles(rest);

  // Render category sections.
  if (categoryGridEl) {
    categoryGridEl.innerHTML = CATEGORIES.map((cat) => {
      const catArticles = categorized[cat.key] || [];
      if (catArticles.length === 0) return '';
      return renderCategorySection(cat, catArticles);
    }).join('');
  }

  // Render all stories grid.
  if (grid) {
    grid.innerHTML = indexed.map((article, index) => renderStoryCard(article, index)).join('');
  }

  if (countEl) countEl.textContent = indexed.length + ' articles';
  if (updatedEl && featured.pubDate) {
    updatedEl.textContent = 'Latest: ' + formatDate(featured.pubDate);
  } else if (updatedEl) {
    updatedEl.textContent = 'Updated ' + formatDate(store.fetchedAt);
  }
  if (listSubtitleEl) {
    listSubtitleEl.textContent = indexed.length + ' stories on Nepali share market and gold/silver (past 12h)';
  }

  // Wire up card clicks.
  const cards = Array.prototype.slice.call(grid.querySelectorAll('.c-news-card'));
  cards.forEach(function setupCard(card, index) {
    const article = indexed[index];
    card.addEventListener('click', function () {
      window.location.href = 'news-detail.html?index=' + article.__index;
    });
    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        window.location.href = 'news-detail.html?index=' + article.__index;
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
    const articles = filterRecentArticles(Array.isArray(payload.articles) ? payload.articles : []);
    if (articles.length > 0) {
      renderNewsList(articles);
      return;
    }
    throw new Error('No articles from the past 12 hours in news JSON');
  } catch (error) {
    console.error('[news] JSON fetch failed:', error.message);
  }

  // Try 2: sessionStorage cache.
  try {
    const store = loadArticleStore();
    const articles = filterRecentArticles(Array.isArray(store.articles) ? store.articles : []);
    if (articles.length > 0) {
      renderNewsList(articles);
      return;
    }
  } catch {
    // Ignore.
  }

  // Try 3: static mock fallback.
  try {
    const mockWithIndex = MOCK_ARTICLES.map((a, i) => ({ ...a, __index: i }));
    renderNewsList(mockWithIndex);
    saveArticleStore({ articles: mockWithIndex, fetchedAt: new Date().toISOString() });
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
