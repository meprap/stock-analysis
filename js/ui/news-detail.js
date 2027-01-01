// News detail page: reads an article ID from the URL, looks it up in
// sessionStorage (populated by news-list.js), and renders the full article.

import { initThemeToggle } from './theme-toggle.js';

const URL_PARAM = 'id';
const TITLE_ID = 'news-detail-title';
const DATE_ID = 'news-detail-date';
const AUTHOR_ID = 'news-detail-author';
const SOURCE_ID = 'news-detail-source';
const CONTENT_ID = 'news-detail-content';
const ORIGINAL_LINK_ID = 'news-detail-original-link';
const SESSION_KEY = 'nepse-news-articles';

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(isoString) {
  if (!isoString) return 'Date unavailable';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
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
  return {};
}

function initBackButton() {
  const backBtn = document.getElementById('js-back');
  if (backBtn) {
    backBtn.addEventListener('click', function () {
      window.location.href = 'news.html';
    });
  }
}

function renderArticle(article) {
  const titleEl = document.getElementById(TITLE_ID);
  const dateEl = document.getElementById(DATE_ID);
  const authorEl = document.getElementById(AUTHOR_ID);
  const sourceEl = document.getElementById(SOURCE_ID);
  const contentEl = document.getElementById(CONTENT_ID);
  const linkEl = document.getElementById(ORIGINAL_LINK_ID);

  if (titleEl) titleEl.textContent = escapeHtml(article.title || 'Untitled');
  if (dateEl) dateEl.textContent = formatDate(article.pubDate);
  if (authorEl) authorEl.textContent = article.author ? 'By ' + escapeHtml(article.author) : '';
  if (sourceEl) sourceEl.textContent = 'Kathmandu Post';
  if (contentEl) {
    const description = escapeHtml(article.description || 'No description available.');
    contentEl.innerHTML = '<p>' + description.replace(/\n/g, '</p><p>') + '</p>';
  }
  if (linkEl && article.link) {
    linkEl.href = article.link;
  }
}

export function initNewsDetail() {
  initBackButton();
  initThemeToggle();

  const articleId = getUrlParam(URL_PARAM);
  if (!articleId) {
    const contentEl = document.getElementById(CONTENT_ID);
    if (contentEl) {
      contentEl.innerHTML =
        '<p class="text-muted">No article specified. <a href="news.html">Return to news listing</a>.</p>';
    }
    return;
  }

  const store = loadArticleStore();
  const article = store[articleId];

  if (!article) {
    const contentEl = document.getElementById(CONTENT_ID);
    if (contentEl) {
      contentEl.innerHTML =
        '<p class="text-muted">Article not found. It may have expired from the session cache. <a href="news.html">Return to news listing</a>.</p>';
    }
    return;
  }

  renderArticle(article);
}
