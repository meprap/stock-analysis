// News detail page: reads an article index from the URL, looks it up in
// sessionStorage (populated by news-list.js), and renders the full article
// in a portal-style layout with category badge, byline, share buttons,
// and related stories.

import { initThemeToggle } from './theme-toggle.js';

const URL_PARAM = 'index';
const TITLE_ID = 'news-detail-title';
const DATE_ID = 'news-detail-date';
const AUTHOR_ID = 'news-detail-author';
const SOURCE_ID = 'news-detail-source';
const CONTENT_ID = 'news-detail-content';
const ORIGINAL_LINK_ID = 'news-detail-original-link';
const CATEGORY_ID = 'news-detail-category';
const READ_TIME_ID = 'news-detail-detail';
const SUBTITLE_ID = 'news-detail-subtitle';
const RELATED_GRID_ID = 'news-related-grid';
const SESSION_KEY = 'nepse-news-articles';

const CATEGORY_BADGE_CLASSES = {
  'share-market': 'c-news-detail__badge--share-market',
  'gold-silver': 'c-news-detail__badge--gold-silver',
  'economy': 'c-news-detail__badge--economy',
  'markets': 'c-news-detail__badge--markets',
};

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
    timeStyle: 'short',
  }).format(d);
}

function readTime(description) {
  if (!description) return '1 min read';
  const words = String(description).split(/\s+/).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return minutes + ' min read';
}

function getUrlParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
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

function initBackButton() {
  const backBtn = document.getElementById('js-back');
  if (backBtn) {
    backBtn.addEventListener('click', function () {
      window.location.href = 'news.html';
    });
  }
}

function categoryBadgeClass(category) {
  if (!category) return '';
  const key = String(category).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return CATEGORY_BADGE_CLASSES[key] || '';
}

function detectCategory(article) {
  const cleanTitle = String(article.title || '').replace(/\s+-\s+[^-]+$/, '');
  const text = (cleanTitle + ' ' + (article.description || '')).toLowerCase();
  if (/सुनचाँदी|सुनको मूल्य|सुनको भाउ|सुन र चाँदी|चाँदीको मूल्य|चाँदी|\b(gold|silver|bullion|precious metal|fine gold|tejabi gold|fenegosida|tola)\b/.test(text)) {
    return 'gold-silver';
  }
  return 'share-market';
}

function renderArticle(article, store) {
  const titleEl = document.getElementById(TITLE_ID);
  const dateEl = document.getElementById(DATE_ID);
  const authorEl = document.getElementById(AUTHOR_ID);
  const sourceEl = document.getElementById(SOURCE_ID);
  const contentEl = document.getElementById(CONTENT_ID);
  const linkEl = document.getElementById(ORIGINAL_LINK_ID);
  const categoryEl = document.getElementById(CATEGORY_ID);
  const readTimeEl = document.getElementById(READ_TIME_ID);
  const subtitleEl = document.getElementById(SUBTITLE_ID);
  const heroImageEl = document.querySelector('.c-news-detail__hero-image');

  const category = detectCategory(article);

  if (titleEl) titleEl.textContent = escapeHtml(article.title || 'Untitled');
  if (dateEl) dateEl.textContent = formatDate(article.pubDate || store.fetchedAt);
  if (authorEl) authorEl.textContent = escapeHtml(article.source || 'Nepal News');
  if (sourceEl) sourceEl.textContent = escapeHtml(article.source || 'Nepal News');
  if (categoryEl) {
    categoryEl.textContent = category
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    categoryEl.className = 'c-news-detail__badge ' + categoryBadgeClass(category);
  }
  if (readTimeEl) {
    readTimeEl.textContent = '· ' + readTime(article.description);
  }
  if (subtitleEl) {
    subtitleEl.textContent = escapeHtml(article.description || 'No description available.');
  }
  if (contentEl) {
    const description = escapeHtml(article.description || 'No description available.');
    contentEl.innerHTML =
      '<p>' + description.replace(/\n/g, '</p><p>') + '</p>' +
      '<p class="mt-4 text-muted small">Source: <a href="' +
      escapeHtml(article.link) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHtml(article.link) + '</a></p>';
  }
  if (linkEl && article.link) {
    linkEl.href = article.link;
  }
  if (heroImageEl) {
    const hue = (Number(article.__index) * 37) % 360;
    if (article.imageUrl) {
      heroImageEl.innerHTML =
        '<div class="c-news-image-placeholder c-news-image-placeholder--detail" style="--hue:' +
        hue +
        'deg;display:none;"></div>' +
        '<img src="' +
        escapeHtml(article.imageUrl) +
        '" alt="' +
        escapeHtml(article.title) +
        '" class="c-news-detail-image-img" loading="eager" onerror="this.style.display=\'none\';var p=this.previousElementSibling;if(p)p.style.display=\'block\';">';
    } else {
      heroImageEl.innerHTML =
        '<div class="c-news-image-placeholder c-news-image-placeholder--detail" style="--hue:' +
        hue +
        'deg"></div>';
    }
  }
}

function renderRelated(articles, currentIndex) {
  const grid = document.getElementById(RELATED_GRID_ID);
  if (!grid) return;

  const related = articles
    .map((a, i) => ({ ...a, __index: i }))
    .filter((a) => a.__index !== currentIndex)
    .slice(0, 6);

  if (related.length === 0) {
    grid.innerHTML = '<p class="text-muted">No related stories.</p>';
    return;
  }

  grid.innerHTML = related.map((article) => {
    const hue = (article.__index * 37) % 360;
    const imageUrl = article.imageUrl;
    return (
      '<article class="c-news-card" role="link" aria-label="' +
        escapeHtml(article.title) + '" tabindex="0">' +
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
            '<span class="c-news-card__source">' +
              escapeHtml(article.source || 'Nepal News') +
            '</span>' +
            '<span class="c-news-card__date">' +
              escapeHtml(formatDate(article.pubDate)) +
            '</span>' +
          '</div>' +
          '<h3 class="c-news-card__title">' +
            escapeHtml(article.title) +
          '</h3>' +
        '</div>' +
      '</article>'
    );
  }).join('');

  const cards = Array.prototype.slice.call(grid.querySelectorAll('.c-news-card'));
  cards.forEach(function setupCard(card, index) {
    const article = related[index];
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

export function initNewsDetail() {
  initBackButton();
  initThemeToggle();

  const articleIndex = getUrlParam(URL_PARAM);
  if (articleIndex === null) {
    const contentEl = document.getElementById(CONTENT_ID);
    if (contentEl) {
      contentEl.innerHTML =
        '<p class="text-muted">No article specified. <a href="news.html">Return to news listing</a>.</p>';
    }
    return;
  }

  const index = Number(articleIndex);
  if (!Number.isFinite(index) || index < 0) {
    const contentEl = document.getElementById(CONTENT_ID);
    if (contentEl) {
      contentEl.innerHTML =
        '<p class="text-muted">Invalid article. <a href="news.html">Return to news listing</a>.</p>';
    }
    return;
  }

  const store = loadArticleStore();
  if (!store || !Array.isArray(store.articles)) {
    const contentEl = document.getElementById(CONTENT_ID);
    if (contentEl) {
      contentEl.innerHTML =
        '<p class="text-muted">No news data available. <a href="news.html">Return to news listing</a>.</p>';
    }
    return;
  }

  const article = store.articles[index];
  if (!article) {
    const contentEl = document.getElementById(CONTENT_ID);
    if (contentEl) {
      contentEl.innerHTML =
        '<p class="text-muted">Article not found. <a href="news.html">Return to news listing</a>.</p>';
    }
    return;
  }

  renderArticle(article, store);
  renderRelated(store.articles, index);
}

// Auto-initialize when the module loads.
initNewsDetail();
